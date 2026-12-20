import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../Models/Users';
import Cart from '../Models/Cart_Items';
import Order from '../Models/Orders';
import OTP from '../Models/OTP';
import sendToken from '../Utils/jwt';
import dotenv from 'dotenv';
import cloudinary from 'cloudinary';
import { Readable } from 'stream';
import { BrevoClient } from '@getbrevo/brevo';
import AdminNotification from '../Models/AdminNotification';
import { OAuth2Client } from 'google-auth-library';
import SystemSettings from '../Models/SystemSettings';
import UserSession from '../Models/UserSession';
import { createUserSession, clearUserSession, rotateRefreshTokenCookie } from '../Utils/sessionHelper';
import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import {
  escapeHtml,
  getPublicErrorMessage,
  hashToken,
  isNonEmptyString,
  isValidEmail,
  isValidImageMagicBytes,
  logSecurityEvent,
  safeStringEqual,
  sanitizeShippingAddress,
} from '../Utils/security';

dotenv.config();

cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const brevoClient = new BrevoClient({ apiKey: process.env.BREVO_API_KEY || '' });

const googleClient = new OAuth2Client(process.env.GOOGLE_LOGIN_CLIENT_ID);

const getDeletedUserPlaceholderId = async (): Promise<any> => {
  const email = "deleted_user@tastyhub.com";
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name: "Deleted User",
      email,
      password: crypto.randomBytes(20).toString('hex'),
      role: "user",
      isActive: false,
    });
  }
  return user._id;
};

interface MulterRequest extends Request {
  file?: Express.Multer.File;
}

const generateOTP = (): string => {
  return crypto.randomInt(100000, 999999).toString();
};

const sendOTPEmail = async (email: string, otp: string, name: string): Promise<void> => {
  const sendSmtpEmail: any = {};
  sendSmtpEmail.to = [{ email }];
  sendSmtpEmail.sender = {
    email: process.env.BREVO_FROM_EMAIL || '',
    name: process.env.BREVO_FROM_NAME || 'TastyHub',
  };
  sendSmtpEmail.subject = 'Verify Your TastyHub Account';
  sendSmtpEmail.htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; background-color: #ffffff; padding: 20px 15px; }
        .email-container { max-width: 600px; margin: 0 auto; width: 100%; }
        .content { padding: 10px 0; }
        .logo { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #2d2d2d; }
        .logo-text { font-size: 24px; font-weight: 700; color: #2d2d2d; letter-spacing: -0.5px; }
        .greeting { font-size: 18px; color: #2d2d2d; margin-bottom: 20px; font-weight: 600; }
        .message { font-size: 15px; color: #666666; line-height: 1.8; margin-bottom: 20px; }
        .otp-section { text-align: center; margin: 30px 0; padding: 30px 15px; border-top: 1px solid #e5e5e5; border-bottom: 1px solid #e5e5e5; }
        .otp-label { font-size: 12px; color: #888888; margin-bottom: 18px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600; }
        .otp-code { border: 2px dashed #d0d0d0; padding: 20px 30px; display: inline-block; font-size: 32px; font-weight: 700; color: #2d2d2d; letter-spacing: 8px; margin: 10px 0; }
        .timer-text { font-size: 13px; color: #888888; margin-top: 20px; line-height: 1.6; }
        .divider { height: 1px; background-color: #e5e5e5; margin: 25px 0; }
        .info-box { border-left: 3px solid #2d2d2d; padding: 15px 15px; margin: 25px 0; }
        .info-text { font-size: 14px; color: #666666; line-height: 1.7; }
        .warning { font-size: 13px; color: #888888; line-height: 1.8; margin-top: 25px; }
        .support-link { color: #2d2d2d; text-decoration: underline; font-weight: 500; }
        .footer { text-align: center; padding: 25px 15px 10px; border-top: 2px solid #2d2d2d; margin-top: 30px; }
        .footer-brand { font-size: 18px; font-weight: 600; color: #2d2d2d; margin-bottom: 8px; }
        .footer-text { font-size: 14px; color: #666666; margin-bottom: 15px; }
        .footer-copyright { font-size: 12px; color: #999999; margin-top: 12px; line-height: 1.6; }
      </style>
    </head>
    <body>
      <div class="email-container">
        <div class="content">
          <div class="logo"><div class="logo-text">OTP For Email Verification</div></div>
          <p class="greeting">Hello ${escapeHtml(name)},</p>
          <p class="message">Thank you for signing up with TastyHub! We're excited to have you on board.</p>
          <p class="message">To complete your registration and verify your email address, please use the verification code below:</p>
          <div class="otp-section">
            <div class="otp-label">Verification Code</div>
            <div class="otp-code">${otp}</div>
            <p class="timer-text">This code expires in 10 minutes</p>
          </div>
          <div class="info-box">
            <p class="info-text">Once verified, you'll have full access to explore and order from hundreds of restaurants near you.</p>
          </div>
          <div class="divider"></div>
          <p class="warning">If you didn't create a TastyHub account, please ignore this email or contact our support team at <a href="mailto:support@tastyhub.com" class="support-link">support@tastyhub.com</a> if you have concerns.</p>
        </div>
        <div class="footer">
          <p class="footer-brand">TastyHub</p>
          <p class="footer-text">Your effortless food delivery solution</p>
          <p class="footer-copyright">© ${new Date().getFullYear()} TastyHub. All rights reserved.<br>This is an automated message. Please do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  try {
    await brevoClient.transactionalEmails.sendTransacEmail(sendSmtpEmail);
  } catch (error: any) {
    throw new Error(`Email delivery failed: ${error.message}`);
  }
};

const sendPasswordResetOTPEmail = async (email: string, otp: string, name: string): Promise<void> => {
  const sendSmtpEmail: any = {};
  sendSmtpEmail.to = [{ email }];
  sendSmtpEmail.sender = {
    email: process.env.BREVO_FROM_EMAIL || '',
    name: process.env.BREVO_FROM_NAME || 'TastyHub',
  };
  sendSmtpEmail.subject = 'Reset Your TastyHub Password';
  sendSmtpEmail.htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; background-color: #ffffff; padding: 20px 15px; }
        .email-container { max-width: 600px; margin: 0 auto; width: 100%; }
        .content { padding: 10px 0; }
        .logo { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #2d2d2d; }
        .logo-text { font-size: 24px; font-weight: 700; color: #2d2d2d; }
        .greeting { font-size: 18px; color: #2d2d2d; margin-bottom: 20px; font-weight: 600; }
        .message { font-size: 15px; color: #666666; line-height: 1.8; margin-bottom: 20px; }
        .otp-section { text-align: center; margin: 30px 0; padding: 30px 15px; border-top: 1px solid #e5e5e5; border-bottom: 1px solid #e5e5e5; }
        .otp-label { font-size: 12px; color: #888888; margin-bottom: 18px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600; }
        .otp-code { border: 2px dashed #d0d0d0; padding: 20px 30px; display: inline-block; font-size: 32px; font-weight: 700; color: #2d2d2d; letter-spacing: 8px; margin: 10px 0; }
        .timer-text { font-size: 13px; color: #888888; margin-top: 20px; line-height: 1.6; }
        .divider { height: 1px; background-color: #e5e5e5; margin: 25px 0; }
        .warning { font-size: 13px; color: #888888; line-height: 1.8; margin-top: 25px; }
        .support-link { color: #2d2d2d; text-decoration: underline; font-weight: 500; }
        .footer { text-align: center; padding: 25px 15px 10px; border-top: 2px solid #2d2d2d; margin-top: 30px; }
        .footer-brand { font-size: 18px; font-weight: 600; color: #2d2d2d; margin-bottom: 8px; }
        .footer-copyright { font-size: 12px; color: #999999; margin-top: 12px; line-height: 1.6; }
      </style>
    </head>
    <body>
      <div class="email-container">
        <div class="content">
          <div class="logo"><div class="logo-text">Password Reset OTP</div></div>
          <p class="greeting">Hello ${escapeHtml(name)},</p>
          <p class="message">We received a request to reset your TastyHub password. Use the verification code below to proceed:</p>
          <div class="otp-section">
            <div class="otp-label">Password Reset Code</div>
            <div class="otp-code">${otp}</div>
            <p class="timer-text">This code expires in 10 minutes</p>
          </div>
          <div class="divider"></div>
          <p class="warning">If you did not request a password reset, please ignore this email or contact support at <a href="mailto:support@tastyhub.com" class="support-link">support@tastyhub.com</a>.</p>
        </div>
        <div class="footer">
          <p class="footer-brand">TastyHub</p>
          <p class="footer-copyright">© ${new Date().getFullYear()} TastyHub. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  try {
    await brevoClient.transactionalEmails.sendTransacEmail(sendSmtpEmail);
  } catch (error: any) {
    throw new Error(`Email delivery failed: ${error.message}`);
  }
};

const sendWelcomeEmail = async (email: string, name: string): Promise<void> => {
  const sendSmtpEmail: any = {};
  sendSmtpEmail.to = [{ email }];
  sendSmtpEmail.sender = {
    email: process.env.BREVO_FROM_EMAIL || '',
    name: process.env.BREVO_FROM_NAME || 'TastyHub',
  };
  sendSmtpEmail.subject = 'Welcome to TastyHub - Your Account is Ready!';
  sendSmtpEmail.htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; background-color: #ffffff; padding: 20px 15px; }
        .email-container { max-width: 600px; margin: 0 auto; width: 100%; }
        .content { padding: 10px 0; }
        .logo { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #2d2d2d; }
        .logo-text { font-size: 28px; font-weight: 700; color: #2d2d2d; }
        .greeting { font-size: 18px; color: #2d2d2d; margin-bottom: 20px; font-weight: 600; }
        .message { font-size: 15px; color: #666666; line-height: 1.8; margin-bottom: 20px; }
        .welcome-section { text-align: center; margin: 30px 0; padding: 25px 15px; border-top: 1px solid #e5e5e5; border-bottom: 1px solid #e5e5e5; }
        .welcome-title { font-size: 22px; color: #2d2d2d; font-weight: 700; margin-bottom: 15px; }
        .welcome-text { font-size: 15px; color: #666666; line-height: 1.8; }
        .cta-section { text-align: center; margin: 30px 0; }
        .cta-button { display: inline-block; background-color: #2d2d2d; color: #ffffff !important; text-decoration: none; padding: 14px 35px; border-radius: 8px; font-size: 15px; font-weight: 600; }
        .features-section { margin: 30px 0; }
        .feature-item { padding: 15px 0; margin-bottom: 20px; border-left: 3px solid #2d2d2d; padding-left: 15px; }
        .feature-title { font-size: 16px; color: #2d2d2d; font-weight: 600; margin-bottom: 8px; }
        .feature-text { font-size: 14px; color: #666666; line-height: 1.6; }
        .divider { height: 1px; background-color: #e5e5e5; margin: 25px 0; }
        .support-section { text-align: center; padding: 20px 15px; margin-top: 25px; border-top: 1px solid #e5e5e5; }
        .support-text { font-size: 14px; color: #666666; margin-bottom: 10px; }
        .support-link { color: #2d2d2d; text-decoration: underline; font-weight: 500; }
        .footer { text-align: center; padding: 25px 15px 10px; border-top: 2px solid #2d2d2d; margin-top: 30px; }
        .footer-brand { font-size: 18px; font-weight: 600; color: #2d2d2d; margin-bottom: 8px; }
        .footer-text { font-size: 14px; color: #666666; margin-bottom: 15px; }
        .footer-copyright { font-size: 12px; color: #999999; margin-top: 12px; line-height: 1.6; }
      </style>
    </head>
    <body>
      <div class="email-container">
        <div class="content">
          <div class="logo"><div class="logo-text">TastyHub</div></div>
          <p class="greeting">Hello ${escapeHtml(name)},</p>
          <p class="message">We're thrilled to welcome you to TastyHub! Your account has been successfully created.</p>
          <div class="welcome-section">
            <div class="welcome-title">Welcome Aboard!</div>
            <p class="welcome-text">Your account is now active. Discover amazing restaurants and enjoy fast delivery right to your doorstep.</p>
          </div>
          <div class="cta-section">
            <a href="${process.env.FRONTEND_URL || 'https://tasty-hub-e-commerce-website.vercel.app/'}" class="cta-button">Start Ordering Now</a>
          </div>
          <p class="message">Here's what you can enjoy with TastyHub:</p>
          <div class="features-section">
            <div class="feature-item"><div class="feature-title">Wide Selection</div><p class="feature-text">Browse through multiple categories to find exactly what you're craving.</p></div>
            <div class="feature-item"><div class="feature-title">Fast Delivery</div><p class="feature-text">Get your food delivered quickly with real-time order tracking.</p></div>
            <div class="feature-item"><div class="feature-title">Secure Payments</div><p class="feature-text">Enjoy safe and convenient payment options for a hassle-free checkout.</p></div>
          </div>
          <div class="divider"></div>
          <div class="support-section">
            <p class="support-text">Have questions? Contact us at <a href="mailto:support@tastyhub.com" class="support-link">support@tastyhub.com</a></p>
          </div>
        </div>
        <div class="footer">
          <p class="footer-brand">TastyHub</p>
          <p class="footer-text">Your effortless food delivery solution</p>
          <p class="footer-copyright">© ${new Date().getFullYear()} TastyHub. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  try {
    await brevoClient.transactionalEmails.sendTransacEmail(sendSmtpEmail);
  } catch (error: any) {
    console.error('Failed to send welcome email:', error);
  }
};

const MAX_OTP_ATTEMPTS = 5;
const MAX_OTP_RESENDS = 5;
const GUEST_EMAIL = 'guest_customer@tastyhub.com';
const REMEMBER_TOKEN_HEADER = (process.env.REMEMBER_TOKEN_HEADER || '').trim().toLowerCase();

const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, email, password } = req.body;

    if (!isNonEmptyString(name) || !isValidEmail(email) || !isNonEmptyString(password)) {
      res.status(400).json({ success: false, message: 'Please enter valid name, email, and password' });
      return;
    }

    const cleanName = name.trim().slice(0, 100);
    const cleanEmail = email.trim().toLowerCase();

    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ success: false, message: 'Password must be between 6 and 128 characters' });
      return;
    }

    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      res.status(400).json({ success: false, message: 'User with this email already exists' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await OTP.deleteMany({ email: cleanEmail, type: 'register' });
    await OTP.create({
      email: cleanEmail,
      otp: hashToken(otp),
      userData: { name: cleanName, email: cleanEmail, password: hashedPassword, passwordHashed: true },
      type: 'register',
      expiresAt,
      attempts: 0,
      resendCount: 0,
    });

    try {
      await sendOTPEmail(cleanEmail, otp, cleanName);
      res.status(200).json({ success: true, message: 'OTP sent to your email. Please check your inbox.', email: cleanEmail });
    } catch (emailError: any) {
      await OTP.deleteMany({ email: cleanEmail, type: 'register' });
      res.status(500).json({ success: false, message: 'Failed to send verification email. Please check your email address and try again.' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Registration failed') });
  }
};

const googleAuth = async (req: Request, res: Response): Promise<void> => {
  try {
    const { credential, accessToken, code } = req.body;

    if (!credential && !accessToken && !code) {
      res.status(400).json({ success: false, message: 'No Google credential provided' });
      return;
    }

    let email: string | undefined;
    let name: string | undefined;
    let picture: string | undefined;
    let googleId: string | undefined;

    if (code) {
      const client = new OAuth2Client(
        process.env.GOOGLE_LOGIN_CLIENT_ID,
        process.env.GOOGLE_LOGIN_CLIENT_SECRET,
        `${process.env.GOOGLE_REDIRECT_URI}/auth/callback`
      );

      const { tokens } = await client.getToken(code);
      client.setCredentials(tokens);

      if (!tokens.id_token) {
        res.status(400).json({ success: false, message: 'Failed to retrieve Google ID token' });
        return;
      }

      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: process.env.GOOGLE_LOGIN_CLIENT_ID,
      });

      const payload = ticket.getPayload();
      if (!payload || !payload.email_verified) {
        res.status(400).json({ success: false, message: 'Google account email is not verified' });
        return;
      }

      email = payload.email;
      name = payload.name;
      picture = payload.picture;
      googleId = payload.sub;

    } else if (credential) {

      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_LOGIN_CLIENT_ID,
      });

      const payload = ticket.getPayload();
      if (!payload || !payload.email_verified) {
        res.status(400).json({ success: false, message: 'Google account email is not verified' });
        return;
      }

      email = payload.email;
      name = payload.name;
      picture = payload.picture;
      googleId = payload.sub;

    } else if (accessToken) {

      const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const userInfo = await userInfoResponse.json();

      if (userInfo.error || !userInfo.email || userInfo.verified_email === false) {
        res.status(400).json({ success: false, message: 'Failed to verify Google user info' });
        return;
      }

      email = userInfo.email;
      name = userInfo.name;
      picture = userInfo.picture;
      googleId = userInfo.id;
    }

    if (!email) {
      res.status(400).json({ success: false, message: 'No email found in Google account' });
      return;
    }

    email = email.trim().toLowerCase();

    let user = await User.findOne({ email });

    if (user) {
      if (user.isActive === false) {
        res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact support.' });
        return;
      }
      const updates: any = {};
      if (!user.googleId) updates.googleId = googleId;
      if (picture) updates.image = picture;

      if (Object.keys(updates).length > 0) {
        user = (await User.findOneAndUpdate({ email }, { $set: updates }, { new: true })) as any;
      }

      await createUserSession(user!._id as any, req, res);
      sendToken(user!, 200, res, true);
      return;
    }

    const newUser = await User.create({
      name: name || 'Google User',
      email,
      googleId,
      image: picture || '',
      role: email === process.env.ADMIN_EMAIL ? 'admin' : 'user',
    });

    await AdminNotification.create({
      type: 'new_user',
      title: 'New User Registered',
      message: `${name || 'A new user'} has Created a New Account via Google!`,
      userId: newUser._id,
      userName: name || 'Google User',
      userEmail: email,
      isRead: false,
    });

    try {
      await sendWelcomeEmail(email, name || 'Google User');
    } catch (emailError) {
      console.error('Welcome email failed:', emailError);
    }

    await createUserSession(newUser._id as any, req, res);
    sendToken(newUser, 201, res, true);
  } catch (error: any) {
    console.error('Google auth error:', error);
    res.status(500).json({ success: false, message: 'Google authentication failed' });
  }
};

const verifyOTP = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, otp } = req.body;

    if (!isValidEmail(email) || !isNonEmptyString(otp)) {
      res.status(400).json({ success: false, message: 'Please provide valid email and OTP' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const storedData = await OTP.findOne({ email: cleanEmail, type: 'register' });
    if (!storedData) {
      res.status(400).json({ success: false, message: 'OTP expired or invalid. Please register again.' });
      return;
    }

    if (storedData.expiresAt.getTime() < Date.now()) {
      await OTP.deleteOne({ _id: storedData._id });
      res.status(400).json({ success: false, message: 'OTP has expired. Please register again.' });
      return;
    }

    if (!safeStringEqual(storedData.otp, hashToken(otp.trim()))) {
      storedData.attempts = (storedData.attempts || 0) + 1;
      if (storedData.attempts >= MAX_OTP_ATTEMPTS) {
        await OTP.deleteOne({ _id: storedData._id });
        res.status(400).json({ success: false, message: 'Too many invalid OTP attempts. Please register again.' });
        return;
      }
      await storedData.save();
      res.status(400).json({ success: false, message: 'Invalid OTP. Please check and try again.' });
      return;
    }

    const { name, email: userEmail, password, passwordHashed } = storedData.userData as any;

    const userDoc = new User({
      name,
      email: userEmail,
      password,
      role: userEmail === process.env.ADMIN_EMAIL ? 'admin' : 'user',
    });
    if (passwordHashed) {
      (userDoc as any).$locals.passwordAlreadyHashed = true;
    }
    const user = await userDoc.save();

    await AdminNotification.create({
      type: 'new_user',
      title: 'New User Registered',
      message: `${name} has Created a New Account in Our Platform!`,
      userId: user._id,
      userName: name,
      userEmail: userEmail,
      isRead: false,
    });

    await OTP.deleteMany({ email: cleanEmail, type: 'register' });

    try {
      await sendWelcomeEmail(userEmail, name);
    } catch (emailError) {
      console.error('Welcome email failed:', emailError);
    }

    await createUserSession(user._id as any, req, res);
    sendToken(user, 201, res, true);
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const resendOTP = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email } = req.body;

    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please provide a valid email' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const storedData = await OTP.findOne({ email: cleanEmail, type: 'register' });
    if (!storedData) {
      res.status(400).json({ success: false, message: 'No pending verification for this email. Please register again.' });
      return;
    }

    if ((storedData.resendCount || 0) >= MAX_OTP_RESENDS) {
      res.status(429).json({ success: false, message: 'Maximum OTP resend limit reached. Please register again.' });
      return;
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    storedData.otp = hashToken(otp);
    storedData.expiresAt = expiresAt;
    storedData.attempts = 0;
    storedData.resendCount = (storedData.resendCount || 0) + 1;
    await storedData.save();

    try {
      await sendOTPEmail(cleanEmail, otp, storedData.userData?.name || 'User');
      res.status(200).json({ success: true, message: 'OTP resent successfully. Please check your email.' });
    } catch {
      res.status(500).json({ success: false, message: 'Failed to resend verification email. Please try again.' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password, rememberMe } = req.body;

    if (!isValidEmail(email) || !isNonEmptyString(password)) {
      res.status(400).json({ success: false, message: 'Please enter valid email and password' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail === GUEST_EMAIL) {
      res.status(401).json({ success: false, message: 'Invalid credentials' });
      return;
    }

    const user = await User.findOne({ email: cleanEmail }).select('+password');
    if (!user) {
      logSecurityEvent('AUTH_LOGIN_FAILED', { reason: 'user_not_found' });
      res.status(401).json({ success: false, message: 'Invalid credentials' });
      return;
    }

    if (user.isActive === false) {
      logSecurityEvent('AUTH_LOGIN_DEACTIVATED', { userId: String(user._id) });
      res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact support.' });
      return;
    }

    if (!user.password) {
      logSecurityEvent('AUTH_LOGIN_FAILED', { userId: String(user._id), reason: 'oauth_only_account' });
      res.status(401).json({ success: false, message: 'Invalid credentials' });
      return;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      logSecurityEvent('AUTH_LOGIN_FAILED', { userId: String(user._id), reason: 'wrong_password' });
      res.status(401).json({ success: false, message: 'Invalid credentials' });
      return;
    }

    await createUserSession(user._id as any, req, res, rememberMe);
    sendToken(user, 200, res, rememberMe);
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const headerRemember = REMEMBER_TOKEN_HEADER && typeof req.headers[REMEMBER_TOKEN_HEADER] === 'string' ? (req.headers[REMEMBER_TOKEN_HEADER] as string) : '';
    const rememberToken = req.cookies?.tastyhub_remember_me || headerRemember;
    await clearUserSession(rememberToken || '', res);

    let token: string | undefined;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }
    if (token && token !== 'none' && token !== 'null' && token !== 'undefined' && token.split('.').length === 3 && process.env.JWT_SECRET) {
      const decoded: any = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      await User.findByIdAndUpdate(decoded.id, { $set: { accessedCoupons: [] }, $inc: { tokenVersion: 1 } });
      await UserSession.deleteMany({ user: decoded.id });
    }
  } catch (error) {
    console.error('Error clearing session/coupons during logout:', error);
  }

  const reqSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const isSecure = process.env.NODE_ENV === 'production' || reqSecure;
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
    secure: isSecure,
    sameSite: isSecure ? 'none' : 'lax',
  });

  res.status(200).json({ success: true, message: 'Logged out successfully' });
};

const getMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    res.status(200).json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.image,
        shippingAddress: user.shippingAddress,
        isAvailable: user.isAvailable,
        deliveryStatus: user.deliveryStatus,
        walletBalance: user.walletBalance,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const uploadImage = async (req: MulterRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    if (!req.file) {
      res.status(400).json({ success: false, message: 'No image file provided' });
      return;
    }

    if (!isValidImageMagicBytes(req.file.buffer, req.file.mimetype)) {
      logSecurityEvent('UPLOAD_INVALID_SIGNATURE', { userId: String(user._id), mimetype: req.file.mimetype });
      res.status(400).json({ success: false, message: 'Invalid image file content or spoofed MIME type' });
      return;
    }

    const uploadStream = cloudinary.v2.uploader.upload_stream(
      { folder: 'user_profiles', resource_type: 'image', allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif'], public_id: `user_${user._id}_${Date.now()}` },
      async (error, result) => {
        if (error) {
          res.status(500).json({ success: false, message: 'Image upload failed' });
          return;
        }
        const updatedUser = await User.findByIdAndUpdate(user._id, { image: result?.secure_url }, { new: true });
        res.status(200).json({
          success: true,
          message: 'Image uploaded successfully',
          image: result?.secure_url,
          user: {
            _id: updatedUser?._id,
            name: updatedUser?.name,
            email: updatedUser?.email,
            role: updatedUser?.role,
            image: updatedUser?.image,
            shippingAddress: updatedUser?.shippingAddress,
          },
        });
      }
    );

    const stream = Readable.from(req.file.buffer);
    stream.pipe(uploadStream);
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const getUploadedImage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    if (!user.image) {
      res.status(404).json({ success: false, message: 'No image found for this user' });
      return;
    }

    res.status(200).json({ success: true, image: user.image });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const updateProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const { shippingAddress, isAvailable } = req.body;
    const updateData: any = {};
    if (shippingAddress !== undefined) {
      const sanitizedAddress = sanitizeShippingAddress(shippingAddress);
      if (!sanitizedAddress) {
        res.status(400).json({ success: false, message: 'Invalid shipping address format' });
        return;
      }
      updateData.shippingAddress = sanitizedAddress;
    }
    if (isAvailable !== undefined) {
      if (user.role !== 'delivery_executive' || typeof isAvailable !== 'boolean') {
        res.status(400).json({ success: false, message: 'Invalid availability update' });
        return;
      }
      updateData.isAvailable = isAvailable;
    }

    const updatedUser = await User.findByIdAndUpdate(user._id, updateData, { new: true, runValidators: true });

    if (!updatedUser) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        image: updatedUser.image,
        shippingAddress: updatedUser.shippingAddress,
        walletBalance: updatedUser.walletBalance,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const updatePassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const { currentPassword, newPassword } = req.body;

    if (!isNonEmptyString(currentPassword) || !isNonEmptyString(newPassword)) {
      res.status(400).json({ success: false, message: 'Please enter current and new passwords' });
      return;
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ success: false, message: 'New password must be between 6 and 128 characters' });
      return;
    }

    const userWithPassword = await User.findById(user._id).select('+password');

    if (!userWithPassword) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const isMatch = await userWithPassword.comparePassword(currentPassword);

    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Invalid current password' });
      return;
    }

    userWithPassword.password = newPassword;
    userWithPassword.tokenVersion = (userWithPassword.tokenVersion || 0) + 1;
    await userWithPassword.save();
    await UserSession.deleteMany({ user: user._id });
    logSecurityEvent('AUTH_PASSWORD_UPDATED', { userId: String(user._id) });

    res.status(200).json({ success: true, message: 'Password updated successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const DeleteAccount = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const { password } = req.body;

    if (!password) {
      res.status(400).json({ success: false, message: 'Please enter your password to confirm account deletion' });
      return;
    }

    const userWithPassword = await User.findById(user._id).select('+password');

    if (!userWithPassword) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const isMatch = await userWithPassword.comparePassword(password);

    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Invalid password' });
      return;
    }

    if (user.image) {
      try {
        const publicIdMatch = user.image.match(/user_profiles\/user_[^.]+/);
        if (publicIdMatch) {
          await cloudinary.v2.uploader.destroy(publicIdMatch[0]);
        }
      } catch (cloudinaryError) {
        console.error('Failed to delete image from Cloudinary:', cloudinaryError);
      }
    }

    const deletedUserPlaceholderId = await getDeletedUserPlaceholderId();
    const cartDeletion = await Cart.deleteMany({ user: user._id });
    const orderAnonymization = await Order.updateMany({ user: user._id }, { $set: { user: deletedUserPlaceholderId } });
    await UserSession.deleteMany({ user: user._id });
    const userDeletion = await User.findByIdAndDelete(user._id);

    if (!userDeletion) {
      res.status(500).json({ success: false, message: 'Failed to delete user account' });
      return;
    }

    const reqSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const isSecure = process.env.NODE_ENV === 'production' || reqSecure;
    res.cookie('token', 'none', {
      expires: new Date(Date.now() + 10 * 1000),
      httpOnly: true,
      secure: isSecure,
      sameSite: isSecure ? 'none' : 'lax',
    });

    res.status(200).json({
      success: true,
      message: 'Account deleted successfully',
      deletedItems: { carts: cartDeletion.deletedCount, orders: orderAnonymization.modifiedCount },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const sendPasswordResetOTP = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email } = req.body;

    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail }).select('+password');

    const genericSuccessMessage = 'If an eligible account exists with this email, a password reset OTP has been sent.';
    if (!user || (!user.password && user.googleId)) {
      res.status(200).json({ success: true, message: genericSuccessMessage });
      return;
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await OTP.deleteMany({ email: cleanEmail, type: 'reset' });
    await OTP.create({
      email: cleanEmail,
      otp: hashToken(otp),
      type: 'reset',
      expiresAt,
      attempts: 0,
      resendCount: 0,
    });

    try {
      await sendPasswordResetOTPEmail(cleanEmail, otp, user.name || 'User');
      logSecurityEvent('AUTH_PASSWORD_RESET_OTP_SENT', { userId: String(user._id) });
      res.status(200).json({ success: true, message: genericSuccessMessage });
    } catch {
      await OTP.deleteMany({ email: cleanEmail, type: 'reset' });
      res.status(500).json({ success: false, message: 'Failed to send password reset email. Please try again.' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const verifyPasswordResetOTP = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, otp } = req.body;

    if (!isValidEmail(email) || !isNonEmptyString(otp)) {
      res.status(400).json({ success: false, message: 'Please provide valid email and OTP' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const storedData = await OTP.findOne({ email: cleanEmail, type: 'reset' });

    if (!storedData) {
      res.status(400).json({ success: false, message: 'OTP expired or invalid. Please request a new one.' });
      return;
    }

    if (storedData.expiresAt.getTime() < Date.now()) {
      await OTP.deleteOne({ _id: storedData._id });
      res.status(400).json({ success: false, message: 'OTP has expired. Please request a new one.' });
      return;
    }

    if (!safeStringEqual(storedData.otp, hashToken(otp.trim()))) {
      storedData.attempts = (storedData.attempts || 0) + 1;
      if (storedData.attempts >= MAX_OTP_ATTEMPTS) {
        await OTP.deleteOne({ _id: storedData._id });
        res.status(400).json({ success: false, message: 'Too many invalid OTP attempts. Please request a new OTP.' });
        return;
      }
      await storedData.save();
      res.status(400).json({ success: false, message: 'Invalid OTP. Please check and try again.' });
      return;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    storedData.verified = true;
    storedData.resetTokenHash = hashToken(resetToken);
    storedData.expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await storedData.save();

    res.status(200).json({
      success: true,
      message: 'OTP verified successfully. You can now reset your password.',
      resetToken,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'OTP verification failed') });
  }
};

const resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, newPassword, resetToken } = req.body;

    if (!isValidEmail(email) || !isNonEmptyString(newPassword) || !isNonEmptyString(resetToken)) {
      res.status(400).json({ success: false, message: 'Please provide valid email, reset token, and new password' });
      return;
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ success: false, message: 'Password must be between 6 and 128 characters' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const storedData = await OTP.findOne({ email: cleanEmail, type: 'reset' });

    if (!storedData || !storedData.verified || !storedData.resetTokenHash) {
      res.status(400).json({ success: false, message: 'Please verify your OTP before resetting your password.' });
      return;
    }

    if (storedData.expiresAt.getTime() < Date.now()) {
      await OTP.deleteOne({ _id: storedData._id });
      res.status(400).json({ success: false, message: 'Reset token has expired. Please request a new OTP.' });
      return;
    }

    if (!safeStringEqual(storedData.resetTokenHash, hashToken(resetToken.trim()))) {
      logSecurityEvent('AUTH_INVALID_RESET_TOKEN', { emailDomain: cleanEmail.split('@')[1] || 'unknown' });
      res.status(400).json({ success: false, message: 'Invalid reset token. Please restart password reset.' });
      return;
    }

    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    user.password = newPassword;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await UserSession.deleteMany({ user: user._id });
    await OTP.deleteMany({ email: cleanEmail, type: 'reset' });
    logSecurityEvent('AUTH_PASSWORD_RESET_COMPLETED', { userId: String(user._id) });

    res.status(200).json({ success: true, message: 'Password reset successfully. Please login with your new password.' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Password reset failed') });
  }
};

const resendPasswordResetOTP = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email } = req.body;

    if (!isValidEmail(email)) {
      res.status(400).json({ success: false, message: 'Please provide a valid email' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail }).select('+password');

    const genericSuccessMessage = 'If an eligible account exists with this email, a new password reset OTP has been sent.';
    if (!user || (!user.password && user.googleId)) {
      res.status(200).json({ success: true, message: genericSuccessMessage });
      return;
    }

    const storedData = await OTP.findOne({ email: cleanEmail, type: 'reset' });
    if (storedData && (storedData.resendCount || 0) >= MAX_OTP_RESENDS) {
      res.status(429).json({ success: false, message: 'Maximum OTP resend limit reached. Please try again later.' });
      return;
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    if (!storedData) {
      await OTP.create({
        email: cleanEmail,
        otp: hashToken(otp),
        type: 'reset',
        expiresAt,
        attempts: 0,
        resendCount: 1,
      });
    } else {
      storedData.otp = hashToken(otp);
      storedData.expiresAt = expiresAt;
      storedData.verified = false;
      storedData.resetTokenHash = undefined;
      storedData.attempts = 0;
      storedData.resendCount = (storedData.resendCount || 0) + 1;
      await storedData.save();
    }

    try {
      await sendPasswordResetOTPEmail(cleanEmail, otp, user.name || 'User');
      res.status(200).json({ success: true, message: genericSuccessMessage });
    } catch {
      res.status(500).json({ success: false, message: 'Failed to resend OTP. Please try again.' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const FcmToken = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const { fcmToken } = req.body;

    if (!userId || typeof fcmToken !== 'string' || fcmToken.trim().length < 10 || fcmToken.trim().length > 4096) {
      return res.status(400).json({ success: false, message: 'Missing or invalid fcmToken' });
    }

    const cleanToken = fcmToken.trim();
    await User.updateOne(
      { _id: userId },
      { $push: { fcmTokens: { $each: [cleanToken], $slice: -10 } } }
    );
    const user = await User.findById(userId).select('fcmTokens');

    res.status(200).json({
      success: true,
      message: 'FCM token registered successfully',
      tokenCount: user?.fcmTokens?.length || 0,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const getAllCustomers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const adminUser = req.user;

    if (!adminUser || adminUser.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin privileges required.' });
      return;
    }

    const safeLimit = Math.min(1000, Math.max(1, Number(req.query.limit) || 500));
    const safeSkip = Math.max(0, Number(req.query.skip) || 0);
    const users = await User.find({}).select('-password -fcmTokens').sort({ createdAt: -1 }).limit(safeLimit).skip(safeSkip);
    res.status(200).json({ success: true, users, count: users.length });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const deleteCustomerById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const adminUser = req.user;

    if (!adminUser || adminUser.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin privileges required.' });
      return;
    }

    const { userId } = req.params;

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(400).json({ success: false, message: 'Valid User ID is required' });
      return;
    }

    const user = await User.findById(userId);

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    if (user.image) {
      try {
        const publicIdMatch = user.image.match(/user_profiles\/user_[^.]+/);
        if (publicIdMatch) {
          await cloudinary.v2.uploader.destroy(publicIdMatch[0]);
        }
      } catch (cloudinaryError) {
        console.error('Failed to delete image from Cloudinary:', cloudinaryError);
      }
    }

    const deletedUserPlaceholderId = await getDeletedUserPlaceholderId();
    await Cart.deleteMany({ user: userId });
    await Order.updateMany({ user: userId }, { $set: { user: deletedUserPlaceholderId } });
    await User.findByIdAndDelete(userId);

    res.status(200).json({ success: true, message: 'Customer deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const getSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    let settings = await SystemSettings.findOne();
    if (!settings) {
      settings = await SystemSettings.create({});
    }
    res.status(200).json({ success: true, settings });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const updateSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    const adminUser = req.user;
    if (!adminUser || adminUser.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin only.' });
      return;
    }
    const { storeName, storeStatus, freeDeliveryMinAmount, flatDeliveryFee, supportEmail, supportPhone } = req.body;
    let settings = await SystemSettings.findOne();
    if (!settings) {
      settings = new SystemSettings();
    }
    if (storeName !== undefined) {
      if (!isNonEmptyString(storeName) || storeName.trim().length > 100) {
        res.status(400).json({ success: false, message: 'Invalid store name' });
        return;
      }
      settings.storeName = storeName.trim();
    }
    if (storeStatus !== undefined) {
      if (storeStatus !== 'Open' && storeStatus !== 'Closed') {
        res.status(400).json({ success: false, message: 'Invalid store status' });
        return;
      }
      settings.storeStatus = storeStatus;
    }
    if (freeDeliveryMinAmount !== undefined) {
      const parsedMin = Number(freeDeliveryMinAmount);
      if (!Number.isFinite(parsedMin) || parsedMin < 0 || parsedMin > 100000) {
        res.status(400).json({ success: false, message: 'Invalid free delivery minimum amount' });
        return;
      }
      settings.freeDeliveryMinAmount = parsedMin;
    }
    if (flatDeliveryFee !== undefined) {
      const parsedFee = Number(flatDeliveryFee);
      if (!Number.isFinite(parsedFee) || parsedFee < 0 || parsedFee > 10000) {
        res.status(400).json({ success: false, message: 'Invalid flat delivery fee' });
        return;
      }
      settings.flatDeliveryFee = parsedFee;
    }
    if (supportEmail !== undefined) {
      if (!isValidEmail(supportEmail)) {
        res.status(400).json({ success: false, message: 'Invalid support email' });
        return;
      }
      settings.supportEmail = supportEmail.trim().toLowerCase();
    }
    if (supportPhone !== undefined) {
      if (!isNonEmptyString(supportPhone) || supportPhone.trim().length > 25) {
        res.status(400).json({ success: false, message: 'Invalid support phone' });
        return;
      }
      settings.supportPhone = supportPhone.trim();
    }

    await settings.save();
    res.status(200).json({ success: true, message: 'Settings updated successfully', settings });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const toggleUserActiveStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const adminUser = req.user;

    if (!adminUser || adminUser.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied. Admin privileges required.' });
      return;
    }

    const { userId } = req.params;

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(400).json({ success: false, message: 'Valid User ID is required' });
      return;
    }

    const user = await User.findById(userId);

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    user.isActive = user.isActive === false ? true : false;
    if (!user.isActive) {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      await UserSession.deleteMany({ user: user._id });
    }
    await user.save();
    logSecurityEvent('ADMIN_TOGGLE_USER_STATUS', { adminId: String(adminUser._id), targetUserId: String(user._id), isActive: user.isActive });

    res.status(200).json({
      success: true,
      message: `User account ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const guestLogin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    let user = await User.findOne({ email: GUEST_EMAIL });
    if (!user) {
      user = await User.create({
        name: 'Guest Customer',
        email: GUEST_EMAIL,
        password: crypto.randomBytes(32).toString('hex'),
        role: 'user',
        isActive: true,
        walletBalance: process.env.NODE_ENV === 'production' ? 0 : 1000
      });
    } else if (process.env.NODE_ENV !== 'production' && (user.walletBalance ?? 0) < 100) {
      user.walletBalance = 1000;
      await user.save();
    }
    await createUserSession(user._id as any, req, res);
    sendToken(user, 200, res, true);
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const getLastLogin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const headerRemember = REMEMBER_TOKEN_HEADER ? req.headers[REMEMBER_TOKEN_HEADER] : undefined;
    const rememberToken = req.cookies.tastyhub_remember_me || headerRemember;
    if (typeof rememberToken !== 'string' || !rememberToken || rememberToken === 'none') {
      res.status(200).json({ success: false, message: 'No cached session token found' });
      return;
    }

    const hashedToken = hashToken(rememberToken);
    const session = await UserSession.findOne({ $or: [{ rememberToken: hashedToken }, { rememberToken }] }).populate('user');
    if (!session || !session.user) {
      res.status(200).json({ success: false, message: 'Session expired or not found' });
      return;
    }

    const user = session.user as any;
    if (!user.isActive) {
      await clearUserSession(rememberToken, res);
      res.status(200).json({ success: false, message: 'Account deactivated' });
      return;
    }

    const currentUA = String(req.headers['user-agent'] || '').slice(0, 500);
    if (session.userAgent && session.userAgent !== currentUA) {
      logSecurityEvent('AUTH_SESSION_UA_MISMATCH', { userId: String(user._id) });
      await clearUserSession(rememberToken, res);
      res.status(200).json({ success: false, message: 'Security validation failed. Please log in again.' });
      return;
    }

    res.status(200).json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.image || '',
        walletBalance: user.walletBalance,
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const continueLogin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const headerRemember = REMEMBER_TOKEN_HEADER ? req.headers[REMEMBER_TOKEN_HEADER] : undefined;
    const rememberToken = req.cookies.tastyhub_remember_me || headerRemember || req.body.rememberToken;
    if (typeof rememberToken !== 'string' || !rememberToken || rememberToken === 'none') {
      res.status(401).json({ success: false, message: 'No cached session token found' });
      return;
    }

    const hashedToken = hashToken(rememberToken);
    const session = await UserSession.findOne({ $or: [{ rememberToken: hashedToken }, { rememberToken }] }).populate('user');
    if (!session || !session.user) {
      res.status(401).json({ success: false, message: 'Session expired or invalid' });
      return;
    }

    const user = session.user as any;
    if (!user.isActive) {
      await clearUserSession(rememberToken, res);
      res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact support.' });
      return;
    }

    const currentUA = String(req.headers['user-agent'] || '').slice(0, 500);
    if (session.userAgent && session.userAgent !== currentUA) {
      logSecurityEvent('AUTH_SESSION_UA_MISMATCH', { userId: String(user._id) });
      await clearUserSession(rememberToken, res);
      res.status(401).json({ success: false, message: 'Security validation failed. Please log in again.' });
      return;
    }

    await createUserSession(user._id, req, res, session.rememberMe !== false);
    sendToken(user, 200, res, session.rememberMe !== false);
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Request failed') });
  }
};

const refreshAccessToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const rawRefresh = req.cookies?.refresh_token;
    if (typeof rawRefresh !== 'string' || !rawRefresh || rawRefresh === 'none') {
      res.status(401).json({ success: false, message: 'No refresh token provided' });
      return;
    }

    const oldHash = hashToken(rawRefresh);
    const session = await UserSession.findOne({ refreshTokenHash: oldHash }).populate('user');
    if (!session || !session.user) {
      logSecurityEvent('AUTH_REFRESH_INVALID_OR_REUSED', { path: req.originalUrl });
      await clearUserSession('', res);
      res.status(401).json({ success: false, message: 'Invalid or expired refresh session' });
      return;
    }

    const now = new Date();
    if (session.expiresAt < now || (session.refreshExpiresAt && session.refreshExpiresAt < now)) {
      await UserSession.deleteOne({ _id: session._id });
      await clearUserSession('', res);
      res.status(401).json({ success: false, message: 'Refresh session expired. Please log in again.' });
      return;
    }

    const currentUA = String(req.headers['user-agent'] || '').slice(0, 500);
    if (session.userAgent && session.userAgent !== currentUA) {
      logSecurityEvent('AUTH_REFRESH_UA_MISMATCH', { userId: String((session.user as any)._id) });
      await UserSession.deleteOne({ _id: session._id });
      await clearUserSession('', res);
      res.status(401).json({ success: false, message: 'Security validation failed. Please log in again.' });
      return;
    }

    const user = session.user as any;
    if (user.isActive === false) {
      await UserSession.deleteOne({ _id: session._id });
      await clearUserSession('', res);
      res.status(403).json({ success: false, message: 'Your account has been deactivated.' });
      return;
    }

    const rotated = await rotateRefreshTokenCookie(session._id as any, oldHash, session.expiresAt, req, res);
    if (!rotated) {
      // Concurrent reuse detected — invalidate all sessions and bump tokenVersion
      await User.findByIdAndUpdate(user._id, { $inc: { tokenVersion: 1 } });
      await UserSession.deleteMany({ user: user._id });
      await clearUserSession('', res);
      logSecurityEvent('AUTH_REFRESH_REUSE_DETECTED', { userId: String(user._id) });
      res.status(401).json({ success: false, message: 'Session revoked due to concurrent token reuse.' });
      return;
    }

    sendToken(user, 200, res, session.rememberMe !== false);
  } catch (error: any) {
    res.status(500).json({ success: false, message: getPublicErrorMessage(error, 'Failed to refresh session') });
  }
};

export {
  register,
  login,
  logout,
  refreshAccessToken,
  getMe,
  updateProfile,
  uploadImage,
  getUploadedImage,
  updatePassword,
  DeleteAccount,
  sendPasswordResetOTP,
  verifyPasswordResetOTP,
  resetPassword,
  resendPasswordResetOTP,
  verifyOTP,
  resendOTP,
  FcmToken,
  getAllCustomers,
  deleteCustomerById,
  googleAuth,
  getSettings,
  updateSettings,
  toggleUserActiveStatus,
  guestLogin,
  getLastLogin,
  continueLogin,
};