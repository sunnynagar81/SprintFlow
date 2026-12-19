import { chromium } from 'playwright-core';
const base = 'http://localhost:5173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('403')) errors.push('console: ' + m.text()); });
const shot = (n) => page.screenshot({ path: `./tests/e2e/screenshots/${n}.png` });

await page.goto(base + '/signup'); await page.waitForTimeout(500); await shot('1-signup');
const email = `ui${Date.now()}@test.com`;
await page.locator('input').nth(0).fill('Ananya Verma');
await page.fill('input[type=email]', email);
await page.fill('input[type=password]', 'password123');
await page.click('button.btn.primary');
await page.waitForURL(base + '/');
await page.waitForTimeout(600); await shot('2-dashboard-empty');
console.log('1. signup + dashboard OK');

await page.click('button:has-text("Create your first workspace")');
await page.fill('input[placeholder="e.g. Acme Corp"]', 'Globex Labs');
await page.click('button[form="create-ws"]');
await page.waitForURL(/\/workspaces\//);
await page.waitForTimeout(500);
await page.click('button:has-text("New project")');
await page.fill('input[placeholder="e.g. Website redesign"]', 'Mobile App');
await page.click('button[form="new-project"]');
await page.waitForSelector('text=Mobile App');
await page.waitForTimeout(400); await shot('3-workspace');
console.log('2. workspace + project OK');

await page.click('a:has-text("Open board")');
await page.waitForURL(/\/projects\//);
await page.waitForTimeout(500);
// add a task via the To Do "+" button
await page.click('button[aria-label="Add task to To Do"]');
await page.fill('input[placeholder="What needs to be done?"]', 'Design login screen');
await page.fill('textarea', 'Match the new brand colours and handle errors inline.');
await page.click('button[form="task-form"]');
await page.waitForSelector('text=Design login screen');
// add a second task into In Progress
await page.click('button[aria-label="Add task to In Progress"]');
await page.fill('input[placeholder="What needs to be done?"]', 'Set up CI pipeline');
await page.click('button[form="task-form"]');
await page.waitForSelector('text=Set up CI pipeline');
await page.waitForTimeout(500); await shot('4-board');
console.log('3. tasks added OK');

// open edit modal and screenshot it
await page.click('article:has-text("Design login screen")');
await page.waitForSelector('.modal');
await page.waitForTimeout(300); await shot('5-task-modal');
await page.click('.modal button.icon-btn');  // close
// drag Set up CI pipeline into Done
await page.locator('article', { hasText: 'Set up CI pipeline' }).dragTo(page.locator('section.column').nth(2));
await page.waitForTimeout(600);
const done = await page.locator('section.column').nth(2).locator('.task-title').allTextContents();
console.log('4. drag to Done:', done);

await page.reload();
await page.waitForSelector('text=Design login screen');
const todo = await page.locator('section.column').nth(0).locator('.task-title').allTextContents();
console.log('5. after reload To Do:', todo);
await page.waitForTimeout(400); await shot('6-board-final');
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
