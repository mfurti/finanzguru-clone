import { FastifyAdapter } from '@nestjs/platform-fastify'
import { createHash } from 'node:crypto'
import helmet from '@fastify/helmet'
import multipart from '@fastify/multipart'
import secureSession from '@fastify/secure-session'
import { ConfigService } from '@nestjs/config'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { Logger } from 'nestjs-pino'
import { cleanupOpenApiDoc, ZodValidationPipe } from 'nestjs-zod'
import { HttpExceptionFilter } from './common/filters/http-exception.filter'
import './modules/auth/session.types'

export const SESSION_COOKIE = 'session'
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60

/**
 * Applies everything `main.ts` and the e2e tests share: prefix, logger,
 * sealed session cookie, zod validation, error format and (outside production)
 * Swagger at /api/docs.
 */
export async function configureApp(app: NestFastifyApplication): Promise<void> {
  const config = app.get(ConfigService)

  app.setGlobalPrefix('api')
  app.useLogger(app.get(Logger))

  const production = config.get<string>('NODE_ENV') === 'production'
  // Security headers. The API only serves JSON, so production gets a deny-all CSP;
  // outside production CSP stays off for the Swagger UI.
  await app.register(helmet, {
    contentSecurityPolicy: production
      ? { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }
      : false,
  })

  await app.register(secureSession, {
    cookieName: SESSION_COOKIE,
    // 32-byte key derived from API_SESSION_SECRET (>= 32 bytes, validated at startup).
    key: createHash('sha256').update(config.getOrThrow<string>('API_SESSION_SECRET')).digest(),
    expiry: SESSION_MAX_AGE_SECONDS,
    cookie: {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: config.getOrThrow<boolean>('COOKIE_SECURE'),
      maxAge: SESSION_MAX_AGE_SECONDS,
    },
  })

  // CSV uploads: one file, max 20 MB.
  await app.register(multipart, { limits: { fileSize: 20 * 1024 * 1024, files: 1 } })

  app.useGlobalPipes(new ZodValidationPipe())
  app.useGlobalFilters(new HttpExceptionFilter())

  if (!production) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Vermögenskompass API')
        .setVersion('0.1.0')
        .addCookieAuth(SESSION_COOKIE)
        .build(),
    )
    SwaggerModule.setup('api/docs', app, cleanupOpenApiDoc(document))
  }
}

/**
 * Fastify adapter with the app's server options. Recipient keys (008) are up to 200 characters
 * and appear URL-encoded in paths (umlauts ×6), so params may be longer than Fastify's 100.
 * `TRUST_PROXY_HOPS` (015): number of proxies in front of the API whose `X-Forwarded-For`
 * entries are trusted (deployment: 1, the web container; Traefik's entry is the client).
 * Read here because the adapter exists before the config module.
 */
export function createFastifyAdapter(): FastifyAdapter {
  const hops = Number(process.env.TRUST_PROXY_HOPS ?? 0)
  return new FastifyAdapter({
    maxParamLength: 1300,
    // Trust the closest `hops` addresses of the chain (connection first).
    trustProxy:
      Number.isInteger(hops) && hops > 0 ? (_address: string, hop: number) => hop < hops : false,
  })
}
