/**
 * Optional end-to-end smoke check with a real browser (Playwright).
 *
 * Not part of `npm test`. Run it against a seeded dev server on port 3004:
 *   npx next dev -H 0.0.0.0 -p 3004
 *   npx playwright install chromium
 *   BASE_URL=http://127.0.0.1:3004 node scripts/e2e-check.cjs
 *
 * It creates documents, imports files, shares them between demo users and
 * checks permissions. Run it on a fresh seed (`npm run db:seed`).
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3004';
const SHOTS = path.resolve('shots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, condition, extra = '') {
  results.push({ name, ok: Boolean(condition) });
  console.log(condition ? 'PASS' : 'FAIL', '-', name, extra);
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage', '--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  global.__page = page;
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push('pageerror: ' + err.message));

  // ---------- 1. Login page ----------
  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Sign in to DocSpace');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: SHOTS + '/01-login.png' });
  check('login page renders demo accounts', (await page.getByRole('button', { name: /Alex Morgan/ }).count()) === 1);

  await page.fill('#email', 'alex@docspace.demo');
  await page.fill('#password', 'wrong-password');
  await page.click('button[type=submit]');
  await page.waitForSelector('p[role=alert]:has-text("Incorrect email or password")', { timeout: 10000 });
  check('wrong password shows an error', true);

  // ---------- 2. Demo login as Alex ----------
  await page.getByRole('button', { name: /Alex Morgan/ }).click();
  await page.waitForURL('**/dashboard', { timeout: 30000 });
  await page.waitForTimeout(700);
  await page.waitForSelector('h1:has-text("My Documents")');
  await page.waitForSelector('article');
  await page.screenshot({ path: SHOTS + '/02-dashboard.png' });
  const ownedTitles = await page.locator('article h3').allTextContents();
  check('dashboard lists Alex documents', ownedTitles.includes('Welcome to DocSpace') && ownedTitles.includes('Product roadmap — Q1'), JSON.stringify(ownedTitles));

  // ---------- 3. Search ----------
  await page.fill('input[type=search]', 'roadmap');
  await page.waitForURL('**/dashboard?q=roadmap', { timeout: 10000 });
  await page.waitForFunction(() => document.querySelectorAll('article').length === 1, null, { timeout: 10000 });
  check('search filters by title', (await page.locator('article h3').allTextContents())[0] === 'Product roadmap — Q1');
  await page.fill('input[type=search]', 'zzz-nothing');
  await page.waitForURL('**/dashboard?q=zzz-nothing', { timeout: 10000 });
  await page.waitForSelector('text=No documents match');
  check('empty search state shows', true);
  await page.getByRole('button', { name: 'Clear search' }).first().click();
  await page.waitForSelector('article');
  check('clear search restores list and input', (await page.inputValue('input[type=search]')) === '' && (await page.locator('article').count()) > 0);

  // ---------- 4. Create + edit + autosave + persistence ----------
  await page.getByRole('button', { name: 'New document' }).click();
  await page.waitForURL('**/documents/**', { timeout: 30000 });
  await page.waitForSelector('.ProseMirror[contenteditable="true"]', { timeout: 30000 });
  const titleInput = page.locator('input[aria-label="Document title"]');
  await titleInput.fill('E2E Test Document');

  const editor = page.locator('.ProseMirror');
  await editor.click();
  await page.keyboard.type('Hello from the end-to-end test.');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Heading 2' }).click();
  await page.keyboard.type('A section heading');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Paragraph' }).click();
  await page.keyboard.type('Some ');
  await page.keyboard.press('Control+b');
  await page.keyboard.type('bold');
  await page.keyboard.press('Control+b');
  await page.keyboard.type(' text.');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Bullet list' }).click();
  await page.keyboard.type('First item');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Second item');

  await page.waitForSelector('header [role=status]:has-text("Unsaved changes"), header [role=status]:has-text("Saving")', { timeout: 10000 });
  await page.waitForSelector('header [role=status] >> text=/^Saved/', { timeout: 20000 });
  check('autosave shows Unsaved/Saving then Saved status', true);
  const h2Count = await page.locator('.ProseMirror h2').count();
  const strongCount = await page.locator('.ProseMirror strong').count();
  const liCount = await page.locator('.ProseMirror ul li').count();
  check('formatting applied in editor', h2Count === 1 && strongCount === 1 && liCount === 2, `h2=${h2Count} strong=${strongCount} li=${liCount}`);

  const footerBefore = await page.locator('main').innerText();
  check('word and character count shown', /\d+ words · \d+ characters/.test(footerBefore));
  await page.screenshot({ path: SHOTS + '/03-editor.png' });

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ProseMirror', { timeout: 30000 });
  const persistedTitle = await page.locator('input[aria-label="Document title"]').inputValue();
  const persistedText = await page.locator('.ProseMirror').innerText();
  const persistedH2 = await page.locator('.ProseMirror h2').count();
  const persistedStrong = await page.locator('.ProseMirror strong').count();
  const persistedLi = await page.locator('.ProseMirror ul li').count();
  check(
    'content persists after refresh',
    persistedTitle === 'E2E Test Document' &&
      persistedText.includes('Hello from the end-to-end test.') &&
      persistedText.includes('A section heading') &&
      persistedH2 === 1 &&
      persistedStrong === 1 &&
      persistedLi === 2,
    JSON.stringify({ persistedTitle, persistedH2, persistedStrong, persistedLi }),
  );

  await page.locator('header').getByRole('button', { name: 'Dashboard' }).click();
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  await page.waitForSelector('article');
  check('new document appears on dashboard', (await page.locator('article h3').allTextContents()).includes('E2E Test Document'));

  // ---------- 5. Import ----------
  const md =
    '# Imported Guide\n\nThis has **bold**, *italic* and `code`.\n\n## Steps\n\n1. First step\n2. Second step\n\n- Bullet A\n- Bullet B\n\n> A quote\n';
  await page.locator('input[type=file]').setInputFiles({
    name: 'Imported Guide.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(md),
  });
  await page.waitForURL('**/documents/**', { timeout: 30000 });
  await page.waitForSelector('.ProseMirror', { timeout: 30000 });
  const importTitle = await page.locator('input[aria-label="Document title"]').inputValue();
  const importH1 = await page.locator('.ProseMirror h1').count();
  const importH2 = await page.locator('.ProseMirror h2').count();
  const importOl = await page.locator('.ProseMirror ol li').count();
  const importUl = await page.locator('.ProseMirror ul li').count();
  const importQuote = await page.locator('.ProseMirror blockquote').count();
  const importStrong = await page.locator('.ProseMirror strong').count();
  const importCode = await page.locator('.ProseMirror code').count();
  check(
    'Markdown import keeps formatting',
    importTitle === 'Imported Guide' &&
      importH1 === 1 &&
      importH2 === 1 &&
      importOl === 2 &&
      importUl === 2 &&
      importQuote === 1 &&
      importStrong === 1 &&
      importCode === 1,
    JSON.stringify({ importTitle, importH1, importH2, importOl, importUl, importQuote, importStrong, importCode }),
  );
  await page.screenshot({ path: SHOTS + '/04-imported.png' });
  await page.locator('header').getByRole('button', { name: 'Dashboard' }).click();
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  await page.waitForSelector('article');

  await page.locator('input[type=file]').setInputFiles({
    name: 'Plain notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Line one\nline two\n\nSecond paragraph'),
  });
  await page.waitForURL('**/documents/**', { timeout: 30000 });
  await page.waitForSelector('.ProseMirror', { timeout: 30000 });
  const txtTitle = await page.locator('input[aria-label="Document title"]').inputValue();
  const txtText = await page.locator('.ProseMirror').innerText();
  check('TXT import creates document', txtTitle === 'Plain notes' && txtText.includes('Line one') && txtText.includes('Second paragraph'), JSON.stringify({ txtTitle }));
  await page.locator('header').getByRole('button', { name: 'Dashboard' }).click();
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  await page.waitForSelector('article');

  await page.locator('input[type=file]').setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await page.waitForSelector('[data-sonner-toast]:has-text("Unsupported file type")', { timeout: 10000 });
  check('unsupported file type is rejected with a message', true);

  // ---------- 6. Sharing: Alex shares Welcome doc with Sara as Viewer ----------
  await page.getByRole('link', { name: 'Welcome to DocSpace' }).click();
  await page.waitForURL('**/documents/**', { timeout: 30000 });
  await page.waitForSelector('.ProseMirror', { timeout: 30000 });
  const welcomeUrl = page.url();
  await page.getByRole('button', { name: 'Share' }).click();
  await page.waitForSelector('[role=dialog]');
  await page.fill('#share-email', 'sara@docspace.demo');
  await page.locator('[role=dialog] form').getByRole('button', { name: 'Viewer', exact: true }).click();
  await page.screenshot({ path: SHOTS + '/05-share-dialog.png' });
  await page.locator('[role=dialog]').getByRole('button', { name: 'Invite' }).click();
  await page.waitForSelector('[role=dialog] button[aria-label="Remove Sara Chen"]', { timeout: 10000 });
  await page.waitForSelector('[data-sonner-toast]:has-text("Shared with Sara Chen")', { timeout: 10000 });
  check('owner can share with another user (Viewer)', true);

  await page.fill('#share-email', 'sara@docspace.demo');
  await page.locator('[role=dialog]').getByRole('button', { name: 'Invite' }).click();
  await page.waitForSelector('#share-error', { timeout: 10000 });
  check('duplicate share is rejected with a message', /already has access/i.test(await page.locator('#share-error').innerText()));
  await page.fill('#share-email', 'nobody@nowhere.test');
  await page.locator('[role=dialog]').getByRole('button', { name: 'Invite' }).click();
  await page.waitForSelector('#share-error:has-text("No DocSpace user")', { timeout: 10000 });
  check('unknown email is rejected', true);
  await page.locator('[role=dialog]').getByRole('button', { name: 'Remove Sara Chen' }).click();
  await page.waitForSelector('[data-sonner-toast]:has-text("Removed access for Sara Chen")', { timeout: 10000 });
  check('owner can remove access', (await page.locator('[role=dialog] button[aria-label="Remove Sara Chen"]').count()) === 0);
  await page.fill('#share-email', 'sara@docspace.demo');
  await page.locator('[role=dialog]').getByRole('button', { name: 'Invite' }).click();
  await page.waitForSelector('[role=dialog] button[aria-label="Remove Sara Chen"]', { timeout: 10000 });
  await page.locator('[role=dialog]').getByRole('button', { name: 'Done' }).click();

  const welcomeId = welcomeUrl.split('/documents/')[1];

  // Alex also shares E2E Test Document with Sara as Editor
  await page.locator('header').getByRole('button', { name: 'Dashboard' }).click();
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  await page.getByRole('link', { name: 'E2E Test Document' }).click();
  await page.waitForURL('**/documents/**', { timeout: 30000 });
  await page.waitForSelector('.ProseMirror', { timeout: 30000 });
  const e2eUrl = page.url();
  await page.getByRole('button', { name: 'Share' }).click();
  await page.waitForSelector('[role=dialog]');
  await page.fill('#share-email', 'sara@docspace.demo');
  await page.locator('[role=dialog]').getByRole('button', { name: 'Invite' }).click();
  await page.waitForSelector('[role=dialog] button[aria-label="Remove Sara Chen"]', { timeout: 10000 });
  await page.locator('[role=dialog]').getByRole('button', { name: 'Done' }).click();

  // ---------- 7. Logout and login as Sara ----------
  await page.locator('header').getByRole('button', { name: 'Dashboard' }).click();
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  await page.waitForSelector('article');
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.waitForURL('**/login', { timeout: 20000 });
  await page.getByRole('button', { name: /Sara Chen/ }).click();
  await page.waitForURL('**/dashboard', { timeout: 30000 });
  await page.waitForTimeout(700);
  await page.waitForSelector('article');
  const saraOwned = await page.locator('article h3').allTextContents();
  check('Sara sees her own documents only', saraOwned.includes('Launch brief — Aurora') && !saraOwned.includes('Welcome to DocSpace'), JSON.stringify(saraOwned));

  await page.getByRole('link', { name: 'Shared with me' }).click();
  await page.waitForURL('**/dashboard/shared', { timeout: 20000 });
  await page.waitForSelector('article');
  const saraShared = await page.locator('article h3').allTextContents();
  const sharedBadges = await page.locator('article').allInnerTexts();
  check(
    'shared documents appear under Shared with me',
    saraShared.includes('Welcome to DocSpace') && saraShared.includes('E2E Test Document') && saraShared.includes('Team handbook'),
    JSON.stringify(saraShared),
  );
  check('permission badges shown on shared cards', sharedBadges.some((t) => t.includes('View only')) && sharedBadges.some((t) => t.includes('Can edit')));
  await page.screenshot({ path: SHOTS + '/06-shared-with-me.png' });

  // ---------- 8. Sara opens viewer doc: read-only ----------
  await page.getByRole('link', { name: 'Welcome to DocSpace' }).click();
  await page.waitForURL('**/documents/**', { timeout: 30000 });
  await page.waitForSelector('.ProseMirror', { timeout: 30000 });
  const viewerEditable = await page.locator('.ProseMirror').getAttribute('contenteditable');
  const viewerToolbar = await page.locator('[role=toolbar]').count();
  const viewerTitleReadonly = await page.locator('input[aria-label="Document title"]').getAttribute('readonly');
  const viewerBanner = await page.locator('main >> text=view-only access').count();
  check(
    'viewer cannot edit (no toolbar, contenteditable=false, read-only title)',
    viewerEditable === 'false' && viewerToolbar === 0 && viewerTitleReadonly !== null && viewerBanner >= 1,
    JSON.stringify({ viewerEditable, viewerToolbar, viewerTitleReadonly }),
  );
  await page.screenshot({ path: SHOTS + '/07-viewer.png' });

  const viewerPatch = await page.evaluate(async (id) => {
    const res = await fetch(`/api/documents/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Hacked by viewer' }),
    });
    return { status: res.status, body: await res.json() };
  }, welcomeId);
  check('server rejects viewer edits through the API', viewerPatch.status === 403 && viewerPatch.body?.error?.code === 'FORBIDDEN', JSON.stringify(viewerPatch));

  await page.getByRole('button', { name: 'Share' }).click();
  await page.waitForSelector('[role=dialog]');
  check(
    'viewer sees read-only share dialog',
    (await page.locator('[role=dialog] >> text=Add a person').count()) === 0 &&
      (await page.locator('[role=dialog] button[aria-label^="Remove"]').count()) === 0,
  );
  await page.keyboard.press('Escape');

  // ---------- 9. Sara edits the editor-shared document ----------
  await page.goto(e2eUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ProseMirror[contenteditable="true"]', { timeout: 30000 });
  const saraToolbar = await page.locator('[role=toolbar]').count();
  await page.locator('.ProseMirror').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\nSara added this line as an editor.');
  await page.waitForSelector('header [role=status]:has-text("Unsaved changes"), header [role=status]:has-text("Saving")', { timeout: 10000 });
  await page.waitForSelector('header [role=status] >> text=/^Saved/', { timeout: 20000 });
  check('editor (non-owner) can edit and save', saraToolbar === 1);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ProseMirror', { timeout: 30000 });
  check('editor changes persist', (await page.locator('.ProseMirror').innerText()).includes('Sara added this line as an editor.'));

  // ---------- 10. Unauthorized user (Jordan) ----------
  await page.goto(BASE + '/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  await page.waitForSelector('article', { timeout: 20000 });
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.waitForURL('**/login', { timeout: 20000 });
  await page.getByRole('button', { name: /Jordan Lee/ }).click();
  await page.waitForURL('**/dashboard', { timeout: 30000 });
  await page.waitForTimeout(700);
  await page.waitForSelector('h1:has-text("My Documents")');
  check('Jordan owns no documents and sees the empty state', (await page.locator('article').count()) === 0 && (await page.locator('text=Start your first document').count()) >= 1);
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.goto(BASE + '/documents/' + welcomeId, { waitUntil: 'domcontentloaded' });
    if (page.url().includes('/documents/')) break;
    await page.waitForTimeout(600);
  }
  await page.waitForSelector('text=You do not have access to this document', { timeout: 20000 });
  check('unauthorized user sees access denied page', true);
  await page.screenshot({ path: SHOTS + '/08-access-denied.png' });

  const jordanPatch = await page.evaluate(async (id) => {
    const res = await fetch(`/api/documents/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Hacked by stranger' }),
    });
    return { status: res.status, body: await res.json() };
  }, welcomeId);
  check('server rejects unauthorized API edit', jordanPatch.status === 403, JSON.stringify(jordanPatch));

  const jordanDelete = await page.evaluate(async (id) => {
    const res = await fetch(`/api/documents/${id}`, { method: 'DELETE' });
    return { status: res.status, body: await res.json() };
  }, welcomeId);
  check('server rejects unauthorized API delete', jordanDelete.status === 403, JSON.stringify(jordanDelete));

  const anon = await browser.newContext();
  const anonPage = await anon.newPage();
  const anonPatch = await anonPage.request.patch(`${BASE}/api/documents/${welcomeId}`, { data: { title: 'Anon' } });
  check('signed-out API edit returns 401', anonPatch.status() === 401);
  await anonPage.goto(`${BASE}/documents/${welcomeId}`, { waitUntil: 'domcontentloaded' });
  await anonPage.waitForURL('**/login**', { timeout: 15000 });
  check('signed-out document visit redirects to login', anonPage.url().includes('/login?next='));
  await anon.close();

  // ---------- 11. Rename and delete as Alex ----------
  await page.goto(BASE + '/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  await page.waitForSelector('h1', { timeout: 20000 });
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.waitForURL('**/login', { timeout: 20000 });
  await page.getByRole('button', { name: /Alex Morgan/ }).click();
  await page.waitForURL('**/dashboard', { timeout: 30000 });
  await page.waitForTimeout(700);
  await page.waitForSelector('article');

  const card = page.locator('article', { hasText: 'Plain notes' });
  await card.getByRole('button', { name: /Actions for/ }).click({ force: true });
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await page.waitForSelector('#rename-title');
  await page.fill('#rename-title', 'Plain notes renamed');
  await page.getByRole('button', { name: 'Save name' }).click();
  await page.waitForSelector('article:has-text("Plain notes renamed")', { timeout: 10000 });
  check('rename from dashboard works', true);

  const renamedCard = page.locator('article', { hasText: 'Plain notes renamed' });
  await renamedCard.getByRole('button', { name: /Actions for/ }).click({ force: true });
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.waitForSelector('[role=dialog]:has-text("Delete “Plain notes renamed”?")');
  await page.screenshot({ path: SHOTS + '/09-delete-confirm.png' });
  await page.getByRole('button', { name: 'Delete document' }).click();
  await page.waitForSelector('article:has-text("Plain notes renamed")', { state: 'detached', timeout: 10000 });
  check('delete with confirmation works', true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('article');
  check('deleted document stays deleted', !(await page.locator('article h3').allTextContents()).includes('Plain notes renamed'));

  // ---------- 12. Responsive: mobile ----------
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOTS + '/10-mobile-dashboard.png' });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.locator('button[aria-label="Close navigation"]').last().waitFor({ state: 'visible', timeout: 5000 });
  await page.screenshot({ path: SHOTS + '/11-mobile-nav.png' });
  check('mobile drawer navigation opens', true);

  await page.goto(e2eUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.ProseMirror', { timeout: 30000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: SHOTS + '/12-mobile-editor.png' });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('mobile editor has no horizontal overflow', overflow <= 1, `overflow=${overflow}`);

  // ---------- Console errors ----------
  const realErrors = consoleErrors.filter((e) => !/Failed to load resource.*(401|403|404|409|422)/.test(e));
  check('no unexpected console errors', realErrors.length === 0, JSON.stringify(realErrors.slice(0, 5)));

  console.log('\n==== SUMMARY ====');
  const failed = results.filter((r) => !r.ok);
  console.log(`${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) console.log('FAILED:', failed.map((f) => f.name).join('; '));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch(async (error) => {
  console.error('SCRIPT ERROR', error);
  try {
    const p = global.__page;
    if (p) {
      console.log('DEBUG url:', p.url());
      console.log('DEBUG body:', (await p.locator('body').innerText()).slice(0, 300).replace(/\n/g, ' | '));
      await p.screenshot({ path: SHOTS + '/99-error.png' });
    }
  } catch {}
  process.exit(2);
});
