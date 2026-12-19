import { Request, Response } from 'express';
import crypto from 'crypto';
import UserSession from '../Models/UserSession';
import mongoose from 'mongoose';

export const createUserSession = async (userId: mongoose.Types.ObjectId, req: Request, res: Response, rememberMe: boolean = true): Promise<string | undefined> => {
  try {

    await UserSession.deleteMany({ user: userId });

    if (!rememberMe) {

      const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
      const secure = process.env.NODE_ENV === 'production' || isSecure;
      res.cookie('tastyhub_remember_me', 'none', {
        expires: new Date(Date.now() + 10 * 1000),
        httpOnly: true,
        secure: secure,
        sameSite: (secure ? 'none' : 'lax') as any,
      });
      return undefined;
    }

    const rememberToken = crypto.randomBytes(40).toString('hex');

    const cookieExpireDays = Number(process.env.COOKIE_EXPIRE) || 365;
    const expiresAt = new Date(Date.now() + cookieExpireDays * 24 * 60 * 60 * 1000);

    const ipAddress = (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || req.ip || '').split(',')[0].trim();
    const userAgent = req.headers['user-agent'] || '';

    await UserSession.create({
      user: userId,
      rememberToken,
      ipAddress,
      userAgent,
      expiresAt,
      rememberMe: true
    });

    const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const secure = process.env.NODE_ENV === 'production' || isSecure;
    const cookieOptions = {
      expires: expiresAt,
      httpOnly: true,
      secure: secure,
      sameSite: (secure ? 'none' : 'lax') as any,
    };

    res.cookie('tastyhub_remember_me', rememberToken, cookieOptions);
    return rememberToken;
  } catch (error) {
    console.error('Error creating user session in DB:', error);
    return undefined;
  }
};

export const clearUserSession = async (rememberToken: string, res: Response) => {
  try {
    if (rememberToken && rememberToken !== 'none') {
      await UserSession.deleteOne({ rememberToken });
    }
  } catch (error) {
    console.error('Error clearing user session in DB:', error);
  } finally {
    const reqSecure = res.req ? (res.req.secure || res.req.headers['x-forwarded-proto'] === 'https') : false;
    const isSecure = process.env.NODE_ENV === 'production' || reqSecure;
    res.cookie('tastyhub_remember_me', 'none', {
      expires: new Date(Date.now() + 10 * 1000),
      httpOnly: true,
      secure: isSecure,
      sameSite: (isSecure ? 'none' : 'lax') as any,
    });
  }
};
