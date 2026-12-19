import { chromium } from 'playwright-core';
const base = 'http://localhost:5173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

const email = `e2e${Date.now()}@test.com`;
await page.goto(base + '/signup');
await page.locator('input').nth(0).fill('Priya Sharma');
await page.fill('input[type=email]', email);
await page.fill('input[type=password]', 'password123');
await page.click('button.primary');
await page.waitForURL(base + '/');
console.log('1. signup -> home OK');

await page.fill('input[placeholder="Company or team name"]', 'Globex Labs');
await page.click('form:has-text("Create a workspace") button');
await page.waitForURL(/\/workspaces\//);
console.log('2. workspace created, url:', page.url());

await page.fill('input[placeholder="Project name"]', 'Mobile App');
await page.click('form:has-text("New project") button');
await page.click('text=Mobile App');
await page.waitForURL(/\/projects\//);
console.log('3. project board opened');

for (const t of ['Design login screen', 'Set up CI pipeline']) {
  await page.fill('input[placeholder^="Add a task"]', t);
  await page.click('button:has-text("Add task")');
  await page.waitForSelector(`text=${t}`);
}
console.log('4. two tasks added');

// Move first task to In Progress using the arrow button
await page.locator('article', { hasText: 'Design login screen' }).locator('button[title="Move right"]').click();
await page.waitForTimeout(400);
// Drag second task into Done column
const src = page.locator('article', { hasText: 'Set up CI pipeline' });
const dst = page.locator('section.column').nth(2);
await src.dragTo(dst);
await page.waitForTimeout(600);
const counts = await page.locator('.column .count').allTextContents();
const doneTitles = await page.locator('section.column').nth(2).locator('.task-title').allTextContents();
const progTitles = await page.locator('section.column').nth(1).locator('.task-title').allTextContents();
console.log('5. counts', counts, 'progress:', progTitles, 'done:', doneTitles);

// Reload to confirm persistence
await page.reload();
await page.waitForSelector('text=Design login screen');
const afterReload = await page.locator('section.column').nth(1).locator('.task-title').allTextContents();
console.log('6. after reload, In Progress:', afterReload);

await page.screenshot({ path: '/home/claude/e2e/board.png', fullPage: true });
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
