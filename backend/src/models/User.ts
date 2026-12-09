import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import { effectivePermissions } from '../config/permissions.js';

export const ROLES = ['admin', 'agent', 'support'] as const;
export type Role = (typeof ROLES)[number];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'agent', required: true },
    active: { type: Boolean, default: true },
    designation: { type: String, trim: true, maxlength: 120, default: '' },
    team: { type: String, trim: true, maxlength: 120, default: '' },
    /** Custom permissions set by an admin; null means "use the role defaults". Ignored for admins. */
    permissions: { type: [String], default: null },
    // Bumped on logout-everywhere / password change to invalidate refresh tokens.
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

export type UserAttrs = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserAttrs>;

export const User = model('User', userSchema);

export function toPublicUser(u: UserDoc) {
  const custom = Array.isArray(u.permissions) && u.role !== 'admin' ? u.permissions : null;
  return {
    id: u.id as string,
    name: u.name,
    email: u.email,
    role: u.role as Role,
    active: u.active,
    /** Effective permissions (what the user can do right now). */
    permissions: effectivePermissions(u.role as Role, custom),
    customPermissions: custom !== null,
    designation: u.designation ?? '',
    team: u.team ?? '',
    lastLoginAt: u.lastLoginAt ?? null,
    createdAt: (u as unknown as { createdAt: Date }).createdAt,
  };
}
export type PublicUser = ReturnType<typeof toPublicUser>;
