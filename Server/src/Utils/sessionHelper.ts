import { Request, Response } from 'express';
import crypto from 'crypto';
import UserSession from '../Models/UserSession';
import mongoose from 'mongoose';
import { hashToken } from './security';

const REFRESH_COOKIE_PATH = '/api/auth';

const getCookieSecurity = (req?: Request) => {
  const reqSecure = req ? (req.secure || req.headers['x-forwarded-proto'] === 'https') : false;
  const secure = process.env.NODE_ENV === 'production' || !!reqSecure;
  return {
    secure,
    sameSite: (secure ? 'none' : 'lax') as 'none' | 'lax',
  };
};

export const createUserSession = async (
  userId: mongoose.Types.ObjectId,
  req: Request,
  res: Response,
  rememberMe: boolean = true
): Promise<string | undefined> => {
  try {
    await UserSession.deleteMany({ user: userId });

    const { secure, sameSite } = getCookieSecurity(req);
    const rememberToken = crypto.randomBytes(40).toString('hex');
    const hashedRememberToken = hashToken(rememberToken);

    const refreshToken = crypto.randomBytes(48).toString('hex');
    const refreshTokenHash = hashToken(refreshToken);

    const cookieExpireDays = rememberMe
      ? Math.min(365, Math.max(1, Number(process.env.COOKIE_EXPIRE) || 30))
      : 1;
    const expiresAt = new Date(Date.now() + cookieExpireDays * 24 * 60 * 60 * 1000);
    const refreshExpiresAt = expiresAt;

    const ipAddress = (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || req.ip || '').split(',')[0].trim();
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 500);

    await UserSession.create({
      user: userId,
      rememberToken: hashedRememberToken,
      refreshTokenHash,
      refreshExpiresAt,
      ipAddress,
      userAgent,
      expiresAt,
      rememberMe,
    });

    // Always issue HttpOnly rotating refresh token scoped to /api/auth
    res.cookie('refresh_token', refreshToken, {
      expires: refreshExpiresAt,
      httpOnly: true,
      secure,
      sameSite,
      path: REFRESH_COOKIE_PATH,
    });

    if (rememberMe) {
      res.cookie('tastyhub_remember_me', rememberToken, {
        expires: expiresAt,
        httpOnly: true,
        secure,
        sameSite,
      });
    } else {
      res.cookie('tastyhub_remember_me', 'none', {
        expires: new Date(Date.now() + 10 * 1000),
        httpOnly: true,
        secure,
        sameSite,
      });
    }

    return rememberToken;
  } catch (error) {
    console.error('Error creating user session in DB:', error);
    return undefined;
  }
};

export const rotateRefreshTokenCookie = async (
  sessionId: mongoose.Types.ObjectId,
  oldRefreshTokenHash: string,
  expiresAt: Date,
  req: Request,
  res: Response
): Promise<boolean> => {
  const newRefreshToken = crypto.randomBytes(48).toString('hex');
  const newHash = hashToken(newRefreshToken);
  const { secure, sameSite } = getCookieSecurity(req);

  const updated = await UserSession.findOneAndUpdate(
    { _id: sessionId, refreshTokenHash: oldRefreshTokenHash },
    { $set: { refreshTokenHash: newHash, refreshExpiresAt: expiresAt } },
    { new: true }
  );

  if (!updated) {
    return false;
  }

  res.cookie('refresh_token', newRefreshToken, {
    expires: expiresAt,
    httpOnly: true,
    secure,
    sameSite,
    path: REFRESH_COOKIE_PATH,
  });
  return true;
};

export const clearUserSession = async (rememberToken: string, res: Response) => {
  try {
    const req = res.req;
    const refreshCookie = req?.cookies?.refresh_token;
    const orFilters: any[] = [];
    if (rememberToken && rememberToken !== 'none') {
      orFilters.push({ rememberToken: hashToken(rememberToken) }, { rememberToken });
    }
    if (typeof refreshCookie === 'string' && refreshCookie && refreshCookie !== 'none') {
      orFilters.push({ refreshTokenHash: hashToken(refreshCookie) });
    }
    if (orFilters.length > 0) {
      await UserSession.deleteOne({ $or: orFilters });
    }
  } catch (error) {
    console.error('Error clearing user session in DB:', error);
  } finally {
    const { secure, sameSite } = getCookieSecurity(res.req);
    res.cookie('tastyhub_remember_me', 'none', {
      expires: new Date(Date.now() + 10 * 1000),
      httpOnly: true,
      secure,
      sameSite,
    });
    res.cookie('refresh_token', 'none', {
      expires: new Date(Date.now() + 10 * 1000),
      httpOnly: true,
      secure,
      sameSite,
      path: REFRESH_COOKIE_PATH,
    });
  }
};
