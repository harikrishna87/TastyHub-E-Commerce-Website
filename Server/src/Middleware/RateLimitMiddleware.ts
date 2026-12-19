import { rateLimit } from "express-rate-limit";
import MongoDBStore from "@iroomit/rate-limit-mongodb";
import { RedisStore } from "rate-limit-redis";
import { createClient } from "redis";

let redisClient: any = undefined;
if (process.env.REDIS_URL) {
  console.log("ℹ️ Rate limiting: Initializing Redis client...");
  redisClient = createClient({ url: process.env.REDIS_URL });
  redisClient.connect().catch((err: any) => {
    console.error("❌ Redis connection error in rate limiter store:", err);
  });
}

const createStore = (prefix: string) => {
  if (redisClient) {
    return new RedisStore({
      prefix: prefix + ":",
      sendCommand: async (...args: string[]) => {
        return redisClient.sendCommand(args);
      },
    });
  } else if (process.env.MONGO_URI) {
    console.log(`ℹ️ Rate limiting: Initializing MongoDB store with prefix "${prefix}"...`);
    return new MongoDBStore({
      uri: process.env.MONGO_URI,
      collectionName: "rate_limits",
      createTtlIndex: true,
      prefix: prefix + "-",
      authSource: "admin",
    });
  } else {
    return undefined;
  }
};

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "production" ? 200 : 2000,
  message: {
    success: false,
    message: "Too many requests from this IP. Please try again after 15 minutes."
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore("api"),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: {
    success: false,
    message: "Too many authentication or OTP requests. Please try again after 15 minutes."
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore("auth"),
});

export const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    success: false,
    message: "Too many chat messages. Please try again after 15 minutes."
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore("chat"),
});

export const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: "Too many inquiry submissions. Please try again after 15 minutes."
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore("inquiry"),
});
