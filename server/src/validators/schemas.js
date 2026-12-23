import { z } from 'zod';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

const text = (label, max) =>
  z
    .string({ required_error: `${label} is required.`, invalid_type_error: `${label} must be text.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

const email = z
  .string({ required_error: 'Email is required.', invalid_type_error: 'Email must be text.' })
  .trim()
  .toLowerCase()
  .email('Enter a valid email address.');

// bcrypt only uses the first 72 bytes, so longer passwords are rejected
const password = z
  .string({ required_error: 'Password is required.', invalid_type_error: 'Password must be text.' })
  .min(6, 'Password must be at least 6 characters.')
  .max(72, 'Password must be 72 characters or fewer.');

const priority = z.enum(PRIORITIES, {
  errorMap: () => ({ message: `Priority must be one of: ${PRIORITIES.join(', ')}` }),
});

const categoryId = z.coerce
  .number({ invalid_type_error: 'Category is required.' })
  .int('Category is required.')
  .positive('Category is required.');

export const registerSchema = z.object({ name: text('Name', 100), email, password });

export const loginSchema = z.object({
  email,
  password: z.string({ required_error: 'Password is required.' }).min(1, 'Password is required.'),
});

export const createTicketSchema = z.object({
  title: text('Title', 200),
  description: text('Description', 5000),
  priority: priority.optional(),
  categoryId,
});

export const updateTicketSchema = z.object({
  title: text('Title', 200).optional(),
  description: text('Description', 5000).optional(),
  priority: priority.optional(),
  categoryId: categoryId.optional(),
});

export const commentSchema = z.object({ content: text('Comment', 2000) });

export const ratingSchema = z.object({
  score: z
    .number({
      required_error: 'Choose a rating from 1 to 5.',
      invalid_type_error: 'Choose a rating from 1 to 5.',
    })
    .int('Choose a rating from 1 to 5.')
    .min(1, 'Choose a rating from 1 to 5.')
    .max(5, 'Choose a rating from 1 to 5.'),
  comment: z.string().trim().max(1000, 'Comment must be 1000 characters or fewer.').optional(),
});