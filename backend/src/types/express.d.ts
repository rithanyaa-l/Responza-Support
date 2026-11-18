import type { Permission } from '../config/permissions.js';
import type { Role } from '../models/User.js';

declare global {
  namespace Express {
    interface AuthUser {
      id: string;
      name: string;
      role: Role;
      /** Set by requirePermission: the user's current effective permissions. */
      permissions?: Permission[];
    }
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
