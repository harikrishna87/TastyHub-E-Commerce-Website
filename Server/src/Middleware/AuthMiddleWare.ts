import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User from '../Models/Users';
import { IUser } from '../Types';
import { logSecurityEvent } from '../Utils/security';

const protect = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  let token: string | undefined;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  if (!token || token === 'none' || token === 'null' || token === 'undefined') {
    res.status(401).json({ success: false, message: 'Not authorized, no token' });
    return;
  }

  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not defined');
    }
    const decoded: any = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (decoded.type && decoded.type !== 'access') {
      logSecurityEvent('AUTH_WRONG_TOKEN_TYPE', { path: req.originalUrl });
      res.status(401).json({ success: false, message: 'Not authorized, invalid token type' });
      return;
    }
    req.user = (await User.findById(decoded.id).select('-password')) as IUser;
    
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authorized, user not found' });
      return;
    }

    if (req.user.isActive === false) {
      logSecurityEvent('AUTH_DEACTIVATED_USER_ACCESS', { userId: String(req.user._id), path: req.originalUrl });
      res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact support.' });
      return;
    }

    const tokenVersion = typeof decoded.tokenVersion === 'number' ? decoded.tokenVersion : 0;
    const currentVersion = typeof req.user.tokenVersion === 'number' ? req.user.tokenVersion : 0;
    if (tokenVersion !== currentVersion) {
      logSecurityEvent('AUTH_REVOKED_TOKEN_ATTEMPT', { userId: String(req.user._id), path: req.originalUrl });
      res.status(401).json({ success: false, message: 'Session invalidated. Please log in again.' });
      return;
    }

    next();
  } catch {
    logSecurityEvent('AUTH_INVALID_TOKEN', { path: req.originalUrl, method: req.method });
    res.status(401).json({ success: false, message: 'Not authorized, token failed' });
  }
};

const authorizeRoles = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      logSecurityEvent('AUTHZ_FORBIDDEN', {
        userId: req.user ? String(req.user._id) : 'anonymous',
        role: req.user?.role || 'none',
        requiredRoles: roles.join(','),
        path: req.originalUrl,
        method: req.method,
      });
      res.status(403).json({ 
        success: false, 
        message: 'You are not authorized to access this route' 
      });
      return;
    }
    next();
  };
};

export { protect, authorizeRoles };