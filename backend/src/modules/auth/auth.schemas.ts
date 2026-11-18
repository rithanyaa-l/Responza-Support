import { z } from 'zod';

export const password = z
  .string()
  .min(8, 'must be at least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'must contain a letter')
  .regex(/[0-9]/, 'must contain a number');

export const loginBody = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

export const updateProfileBody = z.object({
  name: z.string().trim().min(1, 'Full name is required').max(120),
  designation: z.string().trim().max(120).default(''),
  team: z.string().trim().max(120).default(''),
});

export const changePasswordBody = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: password,
});
