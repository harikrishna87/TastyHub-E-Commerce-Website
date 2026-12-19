import { Request, Response } from 'express';
import { Types } from 'mongoose';
import Inquiry from '../Models/Inquiry';
import EmailService from '../Utils/EmailService';
import { getPublicErrorMessage, isNonEmptyString, isValidEmail } from '../Utils/security';

export const createInquiry = async (req: Request, res: Response): Promise<void> => {
  try {
    const { fullname, email, phone, preferredDish, dietaryRestrictions, orderType, message, guestCount, eventDate } = req.body;

    if (
      !isNonEmptyString(fullname) ||
      !isValidEmail(email) ||
      !isNonEmptyString(phone) ||
      !isNonEmptyString(preferredDish) ||
      !isNonEmptyString(dietaryRestrictions) ||
      !isNonEmptyString(orderType) ||
      !isNonEmptyString(message)
    ) {
      res.status(400).json({ success: false, message: 'Please provide valid values for all required fields.' });
      return;
    }

    const parsedGuestCount = guestCount !== undefined ? Math.floor(Number(guestCount)) : 1;
    if (!Number.isFinite(parsedGuestCount) || parsedGuestCount < 1 || parsedGuestCount > 5000) {
      res.status(400).json({ success: false, message: 'Guest count must be a valid number between 1 and 5000.' });
      return;
    }

    const newInquiry = new Inquiry({
      fullname: fullname.trim().slice(0, 100),
      email: email.trim().toLowerCase(),
      phone: phone.trim().slice(0, 25),
      preferredDish: preferredDish.trim().slice(0, 150),
      dietaryRestrictions: dietaryRestrictions.trim().slice(0, 150),
      orderType: orderType.trim().slice(0, 80),
      message: message.trim().slice(0, 2000),
      guestCount: parsedGuestCount,
      eventDate: typeof eventDate === 'string' ? eventDate.trim().slice(0, 40) : '',
    });

    await newInquiry.save();

    EmailService.sendContactInquiryEmail(newInquiry).catch(err => console.error('Failed to notify admin:', err));
    EmailService.sendInquiryConfirmationToCustomer(newInquiry).catch(err => console.error('Failed to confirm to customer:', err));

    res.status(201).json({
      success: true,
      message: 'Inquiry received successfully and saved to database.',
      inquiry: newInquiry,
    });
  } catch (error: any) {
    console.error('❌ Create inquiry error:', error);
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(error, 'Failed to submit contact inquiry.'),
    });
  }
};

export const getInquiries = async (req: Request, res: Response): Promise<void> => {
  try {
    const inquiries = await Inquiry.find({}).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      inquiries,
    });
  } catch (error: any) {
    console.error('❌ Fetch inquiries error:', error);
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(error, 'Failed to retrieve inquiries.'),
    });
  }
};

export const replyToInquiry = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { replyMessage } = req.body;

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid inquiry ID format.' });
      return;
    }

    if (!isNonEmptyString(replyMessage) || replyMessage.trim().length > 3000) {
      res.status(400).json({ success: false, message: 'Reply message must be non-empty and under 3000 characters.' });
      return;
    }

    const inquiry = await Inquiry.findById(id);
    if (!inquiry) {
      res.status(404).json({ success: false, message: 'Inquiry not found.' });
      return;
    }

    const cleanReply = replyMessage.trim();
    inquiry.status = 'Replied';
    inquiry.adminReply = cleanReply;
    await inquiry.save();

    EmailService.sendInquiryReplyToCustomer(inquiry, cleanReply).catch((emailErr) => {
      console.error('❌ Failed to email admin response to customer:', emailErr);
    });

    res.status(200).json({
      success: true,
      message: 'Reply sent successfully and logged in database.',
      inquiry,
    });
  } catch (error: any) {
    console.error('❌ Reply inquiry error:', error);
    res.status(500).json({
      success: false,
      message: getPublicErrorMessage(error, 'Failed to send reply to customer.'),
    });
  }
};
