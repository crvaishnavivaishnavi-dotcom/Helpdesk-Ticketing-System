import { rateLimit } from 'express-rate-limit';

const skipRateLimit = (req) => process.env.NODE_ENV === 'test';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: {
    message: 'Too many authentication attempts. Please try again later.',
  },
  skip: skipRateLimit,
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  message: {
    message: 'Too many requests. Please try again later.',
  },
  skip: skipRateLimit,
});