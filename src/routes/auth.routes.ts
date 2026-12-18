import { Router } from 'express';
import { body } from 'express-validator';
import { authController } from '../controllers/auth.controller';
import { invitationController } from '../controllers/invitation.controller';
import { authMiddleware } from '../middleware/auth';
import {
  authIpLimiter,
  authLimiter,
  generalLimiter,
  loginLimiter,
  refreshLimiter,
} from '../middleware/rateLimiter';

const router = Router();

/** Preview invite for register form (public, rate-limited) */
router.get('/invitation', generalLimiter, invitationController.preview);

/**
 * Whether public (open) signup is enabled — UI CTAs; server env is source of truth.
 * Must NOT use authLimiter: Login/Navbar/Landing each call this on every visit;
 * a 429 makes the UI stick on invite-only even when ALLOW_PUBLIC_SIGNUP=true.
 */
router.get('/registration-options', generalLimiter, authController.registrationOptions);

/**
 * New account registration is permanently closed (public signup and invite
 * redemption alike). Existing accounts keep login and password recovery.
 */
router.post('/register', authLimiter, authController.registrationClosed);

router.post(
  '/login',
  loginLimiter,
  authIpLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  authController.login
);

router.post('/logout', authMiddleware, authController.logout);

/**
 * Background call from the client interceptor whenever an access token ages
 * out — must not share the sign-in budget.
 */
router.post('/refresh', refreshLimiter, authController.refresh);

router.post(
  '/verify-email',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('code').isLength({ min: 6, max: 6 }).withMessage('Code must be 6 digits'),
  ],
  authController.verifyEmail
);

router.post(
  '/resend-verification',
  authLimiter,
  [body('email').isEmail().normalizeEmail().withMessage('Valid email is required')],
  authController.resendVerification
);

router.post(
  '/forgot-password',
  authLimiter,
  [body('email').isEmail().normalizeEmail().withMessage('Valid email is required')],
  authController.forgotPassword
);

router.post(
  '/reset-password',
  authLimiter,
  [
    body('token').notEmpty().withMessage('Token is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ],
  authController.resetPassword
);

router.get('/me', authMiddleware, authController.me);

export default router;
