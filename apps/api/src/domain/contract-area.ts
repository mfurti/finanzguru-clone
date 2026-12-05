/**
 * Area guess for a contract suggestion (018 US3) from the booking's category path and the
 * counterparty; generic words only, never names from the owner's data.
 */
import type { ContractArea } from '@finance/shared'

const RULES: readonly [RegExp, ContractArea][] = [
  [/miete|wohn|nebenkosten/i, 'housing'],
  [/strom|gas|energie|stadtwerke|fernwärme/i, 'energy'],
  [/handy|festnetz|internet|mobilfunk|telekom|vodafone|o2|congstar|1&1/i, 'telecom'],
  [/streaming|netflix|spotify|disney|dazn|audible|abo/i, 'streaming'],
  [/fitness|sport|gym|freizeit|verein/i, 'leisure'],
  [/semester|studi|uni|hochschule|schule|kurs|bildung/i, 'education'],
  [/bahn|deutschlandticket|ticket|auto|kfz|tank|mobilität|carsharing/i, 'mobility'],
  [/kredit|darlehen|finanzierung|rate/i, 'loans'],
]

export function guessArea(categoryPath: string | null, counterparty: string): ContractArea {
  const text = `${categoryPath ?? ''} ${counterparty}`
  return RULES.find(([pattern]) => pattern.test(text))?.[1] ?? 'other'
}
