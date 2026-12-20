import { Response } from 'express';
import { IUser } from '../Types';

interface TokenOptions {
  expires?: Date;
  maxAge?: number;
  httpOnly: boolean;
  sameSite?: 'lax' | 'strict' | 'none';
  secure?: boolean;
}

const ACCESS_TOKEN_MAX_AGE_MS = 15 * 60 * 1000;

const sendToken = (user: IUser, statusCode: number, res: Response, _rememberMe: boolean = true) => {
  const token = user.getJwtToken();

  const req = res.req;
  const isSecure = req ? (req.secure || req.headers['x-forwarded-proto'] === 'https') : false;
  const secure = process.env.NODE_ENV === 'production' || !!isSecure;

  const options: TokenOptions = {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    maxAge: ACCESS_TOKEN_MAX_AGE_MS,
  };

  res
    .status(statusCode)
    .cookie('token', token, options)
    .json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        walletBalance: user.walletBalance,
        image: user.image,
        shippingAddress: user.shippingAddress,
        isAvailable: user.isAvailable,
        deliveryStatus: user.deliveryStatus,
      },
    });
};

export default sendToken;
