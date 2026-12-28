/**
 * Seeded demo accounts. Safe to show in the UI: these are demo credentials.
 * The same accounts are created by `prisma/seed.ts` with password "docspace123".
 */
export const DEMO_PASSWORD = 'docspace123';

export const DEMO_ACCOUNTS = [
  { name: 'Alex Morgan', email: 'alex@docspace.demo', password: DEMO_PASSWORD, role: 'Owns documents and shares them' },
  { name: 'Sara Chen', email: 'sara@docspace.demo', password: DEMO_PASSWORD, role: 'Has shared editor and viewer documents' },
  { name: 'Jordan Lee', email: 'jordan@docspace.demo', password: DEMO_PASSWORD, role: 'Viewer on a shared roadmap' },
] as const;
