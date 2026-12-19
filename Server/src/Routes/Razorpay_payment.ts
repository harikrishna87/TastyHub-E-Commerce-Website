import express, { Request, Response } from "express";
import Razorpay from "razorpay";
import { protect } from "../Middleware/AuthMiddleWare";
import { getPublicErrorMessage } from "../Utils/security";

const payment_router = express.Router();

const instance = new Razorpay({
  key_id: process.env.RAZORPAY_API_KEY!,
  key_secret: process.env.RAZORPAY_SECRET_KEY!,
});

const Process_Payment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { amount } = req.body;

    const amountValue = Number(amount);
    if (!Number.isFinite(amountValue) || amountValue < 1 || amountValue > 100000) {
      res.status(400).json({ success: false, message: "Amount must be a valid number between ₹1 and ₹1,00,000" });
      return;
    }

    const options = {
      amount: Math.round(amountValue * 100),
      currency: "INR",
    };

    const order = await instance.orders.create(options);
    res.status(200).json({ success: true, order });
  } catch (error: any) {
    console.error("Razorpay order creation error:", error);
    res.status(400).json({
      success: false,
      message: getPublicErrorMessage(error, "Razorpay order creation failed"),
    });
  }
};

const Get_Key = async (req: Request, res: Response): Promise<void> => {
  res.status(200).json({ key: process.env.RAZORPAY_API_KEY });
};

payment_router.route("/payment/process").post(protect as any, Process_Payment);
payment_router.route("/getkey").get(protect as any, Get_Key);

export default payment_router;