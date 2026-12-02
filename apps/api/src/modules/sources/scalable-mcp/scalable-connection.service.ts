import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { ConnectResponse } from '@finance/shared'
import { eq } from 'drizzle-orm'
import { DB } from '../../../database/database.constants'
import type { AppDatabase } from '../../../database/drizzle.module'
import { dataSource } from '../../../database/schema'
import { UpstreamError } from '../errors'
import { httpTransport, ScalableMcpClient, type TransportFactory } from './client'
import { SCALABLE_SOURCE_ID, ScalableCredentialStore } from './credential-store'
import { ScalableOAuthProvider } from './oauth-provider'
import { SCALABLE_TRANSPORT } from './scalable-mcp.source'

export { SCALABLE_TRANSPORT } from './scalable-mcp.source'

/**
 * Connect / callback / disconnect for Scalable Capital (004 US1, research R1).
 * The owner logs in on Scalable's own page; the app keeps only the encrypted
 * grant and the tool manifest. Disconnecting deletes the grant, never data.
 */
@Injectable()
export class ScalableConnectionService {
  private readonly logger = new Logger(ScalableConnectionService.name)

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly store: ScalableCredentialStore,
    private readonly config: ConfigService,
    @Inject(SCALABLE_TRANSPORT) private readonly transport: TransportFactory = httpTransport,
  ) {}

  /** Returns Scalable's login URL, or `connected` when the stored grant still works. */
  async connect(): Promise<ConnectResponse> {
    this.store.ensureSource()
    const client = this.client()
    try {
      const result = await client.connect()
      if (result.status === 'authorization_required') {
        return {
          connected: false,
          authorizationUrl: result.authorizationUrl,
          redirectOrigin: new URL(this.redirectUri()).origin,
        }
      }
      await this.activate(client)
      return { connected: true, authorizationUrl: null, redirectOrigin: null }
    } catch (error) {
      throw this.upstream(error)
    } finally {
      await client.close()
    }
  }

  /** Scalable redirected back: check state, exchange the code, verify the connection. */
  async callback(code: string | undefined, state: string | undefined): Promise<void> {
    if (!code || !this.provider().checkState(state)) {
      throw new BadRequestException('Ungültige Antwort von Scalable')
    }
    const client = this.client()
    try {
      await client.finishAuth(code)
      const result = await client.connect()
      if (result.status !== 'connected') throw new UpstreamError('Autorisierung unvollständig')
      await this.activate(client)
    } catch (error) {
      throw this.upstream(error)
    } finally {
      await client.close()
    }
  }

  /**
   * Finishes the login from the address Scalable forwarded to, pasted by the owner (015 T017).
   * On the server Scalable may only forward to a loopback address, which the owner's browser
   * cannot reach; the address still carries `code` and `state`. Only the configured redirect
   * address is accepted, the state check stays the same as in the callback.
   */
  async complete(pasted: string): Promise<void> {
    let url: URL
    try {
      url = new URL(pasted)
    } catch {
      throw new BadRequestException('Das ist keine vollständige Adresse.')
    }
    const expected = new URL(this.redirectUri())
    if (url.origin !== expected.origin || url.pathname !== expected.pathname) {
      throw new BadRequestException(
        'Das ist nicht die Adresse, auf die Scalable nach der Anmeldung weiterleitet.',
      )
    }
    const error = url.searchParams.get('error')
    if (error) {
      throw new BadRequestException(
        ScalableConnectionService.refusal(url.searchParams.get('error_description')) === 'agentic'
          ? 'Scalable hat abgelehnt: „Agentic Investing“ ist in den Sicherheitseinstellungen von Scalable nicht aktiviert.'
          : 'Scalable hat die Anmeldung abgelehnt.',
      )
    }
    await this.callback(
      url.searchParams.get('code') ?? undefined,
      url.searchParams.get('state') ?? undefined,
    )
  }

  /** Why Scalable refused a login: "Agentic Investing" not enabled, or otherwise denied. */
  static refusal(description: string | null | undefined): 'agentic' | 'denied' {
    return /agentic investing/i.test(description ?? '') ? 'agentic' : 'denied'
  }

  /** Deletes the grant; imported accounts and bookings stay. */
  disconnect(): void {
    this.store.ensureSource()
    this.store.clear()
    this.db
      .update(dataSource)
      .set({ status: 'disabled', lastError: null, toolManifest: null })
      .where(eq(dataSource.id, SCALABLE_SOURCE_ID))
      .run()
  }

  private async activate(client: ScalableMcpClient): Promise<void> {
    const manifest = await client.discover()
    this.db
      .update(dataSource)
      .set({ status: 'active', lastError: null, toolManifest: manifest })
      .where(eq(dataSource.id, SCALABLE_SOURCE_ID))
      .run()
  }

  private redirectUri(): string {
    return this.config.getOrThrow<string>('SCALABLE_REDIRECT_URI')
  }

  private provider(): ScalableOAuthProvider {
    return new ScalableOAuthProvider(this.store, this.redirectUri())
  }

  private client(): ScalableMcpClient {
    return new ScalableMcpClient(
      new URL(this.config.getOrThrow<string>('SCALABLE_MCP_URL')),
      this.provider(),
      this.transport,
    )
  }

  private upstream(error: unknown): Error {
    if (error instanceof BadRequestException) return error
    // The cause (e.g. Scalable's OAuth answer) is needed to diagnose; it holds no secrets.
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : ''
    this.logger.warn(
      `Scalable: ${error instanceof Error ? error.message : String(error)}${cause ? ` (${cause})` : ''}`,
    )
    return new BadGatewayException(
      error instanceof UpstreamError ? error.message : 'Scalable ist nicht erreichbar',
    )
  }
}
