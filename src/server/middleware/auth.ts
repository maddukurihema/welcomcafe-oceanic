import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { db } from '../../db/index.ts';
import { users } from '../../db/schema.ts';
import { adminAuth } from '../../lib/firebase-admin.ts';

export type UserRole = 'customer' | 'admin' | 'staff' | 'delivery_partner';

export interface DbUserRecord {
  id: number;
  uid: string;
  email: string;
  name: string;
  phone: string | null;
  role: string;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUserRecord;
}

const DEFAULT_ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL || 'maddukurihema5@gmail.com'
)
  .trim()
  .toLowerCase();

export async function getOrCreateDbUser(decoded: DecodedIdToken): Promise<DbUserRecord> {
  const email = (decoded.email || '').toLowerCase();
  const displayName = decoded.name || (email ? email.split('@')[0] : 'Guest');
  const isDefaultAdmin = Boolean(email && email === DEFAULT_ADMIN_EMAIL);

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.uid, decoded.uid))
    .limit(1);

  if (existing.length > 0) {
    const current = existing[0];
    // Ensure primary owner email always retains admin privileges if not yet promoted
    if (isDefaultAdmin && current.role !== 'admin') {
      const updated = await db
        .update(users)
        .set({ role: 'admin', email, updatedAt: new Date() })
        .where(eq(users.id, current.id))
        .returning();
      return updated[0];
    }
    return current;
  }

  const inserted = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email: email || `${decoded.uid}@user.local`,
      name: displayName,
      role: isDefaultAdmin ? 'admin' : 'customer',
      isActive: true,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email: email || `${decoded.uid}@user.local`,
        updatedAt: new Date(),
      },
    })
    .returning();

  return inserted[0];
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const dbUser = await getOrCreateDbUser(decoded);
    if (!dbUser.isActive) {
      return res.status(403).json({ error: 'Your account has been suspended. Contact support.' });
    }
    req.firebaseUser = decoded;
    req.dbUser = dbUser;
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const dbUser = await getOrCreateDbUser(decoded);
    req.firebaseUser = decoded;
    req.dbUser = dbUser;
  } catch {
    // Ignore invalid optional token for public endpoints
  }
  next();
};

export const requireRole = (allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.dbUser.role as UserRole)) {
      return res.status(403).json({ error: 'Insufficient permissions for this action.' });
    }
    next();
  };
};
