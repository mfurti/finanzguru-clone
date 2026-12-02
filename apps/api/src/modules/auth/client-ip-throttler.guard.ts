import { Injectable } from '@nestjs/common'
import { ThrottlerGuard } from '@nestjs/throttler'

/**
 * Login limit per client (015 R3). The default tracker takes the first entry of `request.ips`,
 * which behind a proxy is the proxy itself (or a value the client sent). `request.ip` is the
 * address after the trusted proxy hops (`TRUST_PROXY_HOPS`): the real client behind the web
 * container and the reverse proxy, or the connection address when no proxy is trusted.
 */
@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(request: Record<string, unknown>): Promise<string> {
    return Promise.resolve(String(request.ip ?? 'unknown'))
  }
}
