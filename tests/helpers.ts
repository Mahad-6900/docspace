import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { hashPassword } from '@/lib/auth-core';
import { expect } from 'vitest';

export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "DocumentShare", "Document", "Session", "User" RESTART IDENTITY CASCADE',
  );
}

let userCounter = 0;

/** Create a test user with a real bcrypt hash. */
export async function createTestUser(name = 'Test User'): Promise<{ id: string; name: string; email: string }> {
  userCounter += 1;
  const email = `user${userCounter}.${Date.now()}@test.local`;
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash: await hashPassword('password123'),
    },
    select: { id: true, name: true, email: true },
  });
  return user;
}

/** Assert that a promise rejects with an AppError of the given code. */
export async function expectAppError(promise: Promise<unknown>, code: AppError['code']) {
  try {
    await promise;
    throw new Error(`Expected AppError(${code}) but the call succeeded`);
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe(code);
    return error as AppError;
  }
}
