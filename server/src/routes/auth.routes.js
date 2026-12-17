import express from 'express';

import {
  register,
  login,
  me,
} from '../controllers/auth.controller.js';

import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

import {
  registerSchema,
  loginSchema,
} from '../validators/schemas.js';

import { authLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

// Register a new employee
router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  register
);

// Login
router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  login
);

// Get logged-in user's profile
router.get(
  '/me',
  authenticate,
  me
);

export default router;