import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { CashflowCategories, CategoryNode } from '@finance/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDemoApp } from '../helpers/demo-app'

/** 016 T020: moving a subcategory under another main category. */
describe('POST /api/categories/:id/move (016 US5)', () => {
  let app: NestFastifyApplication
  let cookie: string

  beforeAll(async () => {
    ;({ app, cookie } = await createDemoApp())
  })

  afterAll(async () => {
    await app?.close()
  })

  const call = (method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) =>
    app.inject({ method, url, headers: { cookie }, ...(payload ? { payload } : {}) })
  const tree = async () => (await call('GET', '/api/categories')).json<CategoryNode[]>()
  const main = (nodes: CategoryNode[], name: string) => nodes.find((node) => node.name === name)!
  const expenses = async () =>
    (
      await call('GET', '/api/cashflow/categories?anchor=2026-10-15&kind=expense')
    ).json<CashflowCategories>()
  const amount = (list: CashflowCategories, id: string) =>
    list.items.find((item) => item.categoryId === id)?.totalCents ?? 0

  it('needs the owner session and a target id', async () => {
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/categories/x/move',
          payload: { parentId: 'y' },
        })
      ).statusCode,
    ).toBe(401)
    expect((await call('POST', '/api/categories/x/move', {})).statusCode).toBe(400)
  })

  it('moves a subcategory with its bookings; colour and kind follow, sums follow for the past', async () => {
    const before = await tree()
    const sumsBefore = await expenses()
    // A subcategory with bookings in the past month, and another expense main category.
    const source = sumsBefore.items.find((item) =>
      item.children.some((child) => child.totalCents > 0),
    )!
    const wohnen = before.find((node) => node.id === source.categoryId)!
    const strom = wohnen.children.find(
      (child) => source.children.find((item) => item.categoryId === child.id)?.totalCents,
    )!
    const target = before.find(
      (node) => node.kind === 'expense' && node.id !== wohnen.id && node.color !== wohnen.color,
    )!
    const bookingsBefore = (
      await call('GET', `/api/transactions?categoryId=${strom.id}&pageSize=200`)
    ).json<{ total: number }>().total

    const moved = await call('POST', `/api/categories/${strom.id}/move`, { parentId: target.id })
    expect(moved.statusCode).toBe(200)
    const after = moved.json<CategoryNode[]>()
    const node = main(after, target.name).children.find((child) => child.id === strom.id)!
    expect(node).toBeTruthy()
    expect(node.color).toBe(target.color)
    expect(node.kind).toBe(target.kind)
    expect(main(after, wohnen.name).children.some((child) => child.id === strom.id)).toBe(false)

    expect(
      (await call('GET', `/api/transactions?categoryId=${strom.id}&pageSize=200`)).json<{
        total: number
      }>().total,
    ).toBe(bookingsBefore)
    const sumsAfter = await expenses()
    expect(sumsAfter.totalCents).toBe(sumsBefore.totalCents)
    const delta = amount(sumsBefore, wohnen.id) - amount(sumsAfter, wohnen.id)
    expect(delta).toBeGreaterThan(0)
    expect(amount(sumsAfter, target.id) - amount(sumsBefore, target.id)).toBe(delta)
  })

  it('takes the income kind when moved under an income category', async () => {
    const nodes = await tree()
    const income = nodes.find((node) => node.kind === 'income')!
    const sub = nodes.find((node) => node.kind === 'expense' && node.children.length > 0)!
      .children[0]!
    const moved = await call('POST', `/api/categories/${sub.id}/move`, { parentId: income.id })
    expect(moved.statusCode).toBe(200)
    const node = main(moved.json<CategoryNode[]>(), income.name).children.find(
      (child) => child.id === sub.id,
    )!
    expect(node.kind).toBe('income')
    expect(node.color).toBe(income.color)
  })

  it('refuses main categories, subcategory targets, the same parent and name clashes', async () => {
    const nodes = await tree()
    const [first, second] = nodes.filter((node) => node.children.length > 0)
    const sub = first!.children[0]!
    expect(
      (await call('POST', `/api/categories/${first!.id}/move`, { parentId: second!.id })).json(),
    ).toMatchObject({
      statusCode: 400,
      statusMessage: 'Nur Unterkategorien können verschoben werden',
    })
    expect(
      (
        await call('POST', `/api/categories/${sub.id}/move`, { parentId: second!.children[0]!.id })
      ).json(),
    ).toMatchObject({ statusCode: 400, statusMessage: 'Ziel muss eine Hauptkategorie sein' })
    expect(
      (await call('POST', `/api/categories/${sub.id}/move`, { parentId: first!.id })).json(),
    ).toMatchObject({
      statusCode: 400,
      statusMessage: 'Unterkategorie ist bereits in dieser Kategorie',
    })
    expect(
      (await call('POST', `/api/categories/missing/move`, { parentId: first!.id })).statusCode,
    ).toBe(404)

    await call('POST', '/api/categories', {
      parentId: second!.id,
      name: sub.name,
      kind: second!.kind,
    })
    const clash = await call('POST', `/api/categories/${sub.id}/move`, { parentId: second!.id })
    expect(clash.statusCode).toBe(409)
    expect(clash.json<{ statusMessage: string }>().statusMessage).toBe(
      `In dieser Kategorie gibt es schon „${sub.name}“`,
    )
  })
})
