import 'express-session';
import type { PublicAdmin } from '../modules/auth/auth.service.js';

declare module 'express-session' {
  interface SessionData {
    adminId: string;
    role: 'super_admin';
    /** Epoch ms of login; enforces the absolute 8h limit and password-reset invalidation. */
    loginAt: number;
  }
}

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAdmin. */
      admin?: PublicAdmin;
    }
  }
}
