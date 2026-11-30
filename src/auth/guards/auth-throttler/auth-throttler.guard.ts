import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

type ThrottledRequest = {
  ip?: string;
  body?: { email?: unknown };
  user?: { id: number };
};

// ✅ rate limits for the auth routes, counted per target instead of per IP
//    alone:
//    - logged in (change-password, /me…) → per user
//    - login → per IP + email, so guessing one account's password is capped,
//      and a misconfigured proxy (every request sharing one IP) still can't
//      lock the whole club out of logging in
//    - everything else (setup-password, refresh) → per IP
@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: ThrottledRequest): Promise<string> {
    if (req.user) return Promise.resolve(`user:${req.user.id}`);

    const ip = req.ip ?? 'unknown';
    const email = req.body?.email;
    return Promise.resolve(
      typeof email === 'string' ? `${ip}|${email.toLowerCase()}` : ip,
    );
  }
}
