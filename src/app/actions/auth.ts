'use server';

import { AppError } from '@/lib/errors';
import { loginSchema } from '@/lib/validation';
import { parseInput } from '@/lib/validation';
import { authenticate } from '@/lib/auth-core';
import { endSession, startSession } from '@/lib/auth';
import { actionError, actionOk, type ActionResult } from '@/lib/action-result';
import { DEMO_ACCOUNTS } from '@/lib/demo';

export async function loginAction(input: {
  email: string;
  password: string;
}): Promise<ActionResult<{ redirectTo: string }>> {
  try {
    const data = parseInput(loginSchema, input);
    const user = await authenticate(data.email, data.password);
    if (!user) {
      throw new AppError('UNAUTHORIZED', 'Incorrect email or password. Please try again.', 401);
    }
    await startSession(user.id);
    return actionOk({ redirectTo: '/dashboard' });
  } catch (error) {
    return actionError(error);
  }
}

/** One-click sign-in for the seeded demo accounts. Only known demo emails are accepted. */
export async function demoLoginAction(email: string): Promise<ActionResult<{ redirectTo: string }>> {
  try {
    const account = DEMO_ACCOUNTS.find((item) => item.email === email);
    if (!account) {
      throw new AppError('BAD_REQUEST', 'That demo account does not exist.', 400);
    }
    const user = await authenticate(account.email, account.password);
    if (!user) {
      throw new AppError(
        'UNAUTHORIZED',
        'Demo accounts are not set up yet. Run the database seed and try again.',
        401,
      );
    }
    await startSession(user.id);
    return actionOk({ redirectTo: '/dashboard' });
  } catch (error) {
    return actionError(error);
  }
}

export async function logoutAction(): Promise<ActionResult<null>> {
  try {
    await endSession();
    return actionOk(null);
  } catch (error) {
    return actionError(error);
  }
}
