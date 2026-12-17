import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';

const AI_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const AI_RATE_LIMIT_MAX_REQUESTS = 10;
const CLEANUP_INTERVAL_MS = 60 * 1000;

/**
 * In-memory rate limit store keyed by userId or client IP.
 * Shared at module scope so all AI endpoints enforce consistent per-minute limits.
 */
const requestStore = new Map<string, number[]>();

const cleanupTimer = setInterval(() => {
  const cutoff = Date.now() - AI_RATE_LIMIT_WINDOW_MS;
  for (const [key, timestamps] of requestStore.entries()) {
    const valid = timestamps.filter((ts) => ts > cutoff);
    if (valid.length === 0) {
      requestStore.delete(key);
    } else if (valid.length !== timestamps.length) {
      requestStore.set(key, valid);
    }
  }
}, CLEANUP_INTERVAL_MS);

// Do not keep the Node.js event loop alive solely for cleanup ticks.
if (typeof cleanupTimer.unref === 'function') {
  cleanupTimer.unref();
}

@Injectable()
export class AiRateLimitGuard implements CanActivate {
  /**
   * Limits callers to 10 AI requests per 60-second sliding window by userId or IP.
   */
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const key = this.getClientKey(request);
    const now = Date.now();
    const cutoff = now - AI_RATE_LIMIT_WINDOW_MS;

    const existing = requestStore.get(key) ?? [];
    const recentTimestamps = existing.filter((ts) => ts > cutoff);

    if (recentTimestamps.length >= AI_RATE_LIMIT_MAX_REQUESTS) {
      requestStore.set(key, recentTimestamps);
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: 'Bạn thao tác AI quá nhanh, vui lòng thử lại sau 1 phút.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    recentTimestamps.push(now);
    requestStore.set(key, recentTimestamps);
    return true;
  }

  private getClientKey(request: any): string {
    const userId = request?.user?.id;
    if (userId) {
      return `user:${String(userId)}`;
    }

    const forwardedFor = request?.headers?.['x-forwarded-for'];
    let ip: string | undefined;

    if (typeof forwardedFor === 'string' && forwardedFor.trim().length > 0) {
      ip = forwardedFor.split(',')[0].trim();
    } else if (Array.isArray(forwardedFor) && forwardedFor.length > 0) {
      ip = String(forwardedFor[0]).split(',')[0].trim();
    }

    if (!ip) {
      ip = request?.ip || request?.socket?.remoteAddress || 'unknown';
    }

    return `ip:${ip}`;
  }
}
