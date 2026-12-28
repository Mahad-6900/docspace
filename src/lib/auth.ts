// Server-only module: uses next/headers cookies. Never import from client components.
import { cookies } from 'next/headers';
import { cache } from 'react';
import {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  createSession,
  resolveSession,
  revokeSession,
  type SessionUser,
} from '@/lib/auth-core';
import { prisma } from '@/lib/prisma';
import { Errors } from '@/lib/errors';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

/** Start a session for a user and set the secure cookie. */
export async function startSession(userId: string): Promise<void> {
  const { token } = await createSession(userId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, { ...cookieOptions, maxAge: Math.floor(SESSION_TTL_MS / 1000) });
}

/** End the current session and clear the cookie. */
export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  await revokeSession(token);
  store.delete(SESSION_COOKIE);
}

/**
 * The signed-in user for this request, or null. Memoised per request, and
 * resolved only from the httpOnly cookie — never from client-supplied IDs.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  return resolveSession(store.get(SESSION_COOKIE)?.value);
});

/** Like getCurrentUser, but throws a 401 domain error when signed out. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw Errors.unauthorized();
  return user;
}

export async function getUserProfile(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, createdAt: true },
  });
}
