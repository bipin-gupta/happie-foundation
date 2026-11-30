import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { AppError } from '../../utils/AppError.js';
import { SESSION_COOKIE_NAME, sessionCookieOptions } from '../../config/session.js';
import { AUDIT_ACTIONS, recordAudit } from '../audit/audit.service.js';
import { loginBodySchema, type LoginBody } from './auth.schema.js';
import { recordSuccessfulLogin, toPublicAdmin, verifyCredentials } from './auth.service.js';
import { destroySession, regenerateSession, saveSession } from './auth.session.js';
import { createLoginLimiters } from './auth.rateLimit.js';

/**
 * Auth routes. There is deliberately no registration endpoint: the only admin
 * is created by `npm run seed:admin` (Blueprint §8).
 */
export function createAuthRouter(): Router {
  const router = Router();

  router.post('/login', ...createLoginLimiters(), validate({ body: loginBodySchema }), async (req, res) => {
    const { email, password } = req.body as LoginBody;
    const requestInfo = { ip: req.ip, userAgent: req.get('user-agent') ?? null };

    const result = await verifyCredentials(email, password);
    if (!result.ok) {
      await recordAudit({
        adminId: result.adminId,
        action: AUDIT_ACTIONS.loginFailure,
        resource: 'admin',
        resourceId: result.adminId?.toString() ?? null,
        metadata: { email, reason: result.reason, ...requestInfo },
      });
      // Same response for every failure: never reveal whether the email exists.
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
    }

    const { admin } = result;
    // New session ID on login prevents session fixation.
    await regenerateSession(req);
    req.session.adminId = admin._id.toString();
    req.session.role = admin.role;
    req.session.loginAt = Date.now();
    await saveSession(req);

    const lastLogin = await recordSuccessfulLogin(admin._id);
    await recordAudit({
      adminId: admin._id,
      action: AUDIT_ACTIONS.loginSuccess,
      resource: 'admin',
      resourceId: admin._id.toString(),
      metadata: requestInfo,
    });

    res.json({ data: toPublicAdmin({ ...admin, lastLogin }) });
  });

  router.post('/logout', async (req, res) => {
    const adminId = req.session?.adminId;
    if (req.session) await destroySession(req);
    res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions());

    if (adminId) {
      await recordAudit({
        adminId,
        action: AUDIT_ACTIONS.logout,
        resource: 'admin',
        resourceId: adminId,
        metadata: { ip: req.ip },
      });
    }
    res.status(204).end();
  });

  router.get('/me', requireAdmin, (req, res) => {
    res.json({ data: req.admin });
  });

  return router;
}
