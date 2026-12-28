import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import {
  authenticate,
  createSession,
  hashPassword,
  resolveSession,
  revokeSession,
  verifyPassword,
} from '@/lib/auth-core';
import { createTestUser, resetDatabase } from './helpers';

describe('authentication and sessions', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('hashes passwords with bcrypt and verifies them', async () => {
    const hash = await hashPassword('docspace123');
    expect(hash).not.toContain('docspace123');
    expect(hash.startsWith('$2')).toBe(true);
    await expect(verifyPassword('docspace123', hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', hash)).resolves.toBe(false);
  });

  it('authenticates only the correct email and password', async () => {
    const user = await createTestUser('Alex');
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword('secret-pass-1') },
    });

    await expect(authenticate(user.email, 'secret-pass-1')).resolves.toEqual({
      id: updated.id,
      name: 'Alex',
      email: user.email,
    });
    await expect(authenticate(user.email.toUpperCase(), 'secret-pass-1')).resolves.toMatchObject({
      id: user.id,
    });
    await expect(authenticate(user.email, 'wrong-password')).resolves.toBeNull();
    await expect(authenticate('missing@test.local', 'secret-pass-1')).resolves.toBeNull();
  });

  it('creates opaque sessions, stores only a hash, and revokes them', async () => {
    const user = await createTestUser('Sara');
    const { token, expiresAt } = await createSession(user.id);

    expect(token.length).toBeGreaterThan(30);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());

    // The raw token must not be in the database.
    const stored = await prisma.session.findMany({ where: { userId: user.id } });
    expect(stored).toHaveLength(1);
    expect(stored[0]?.tokenHash).not.toBe(token);
    expect(stored[0]?.tokenHash).toHaveLength(64);

    await expect(resolveSession(token)).resolves.toMatchObject({ id: user.id, email: user.email });
    await expect(resolveSession('forged-token')).resolves.toBeNull();
    await expect(resolveSession(undefined)).resolves.toBeNull();

    await revokeSession(token);
    await expect(resolveSession(token)).resolves.toBeNull();
  });

  it('rejects expired sessions and removes them', async () => {
    const user = await createTestUser('Jordan');
    const { token } = await createSession(user.id);
    await prisma.session.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await expect(resolveSession(token)).resolves.toBeNull();
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
  });
});
