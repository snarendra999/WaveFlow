import { test, expect, type Page } from '@playwright/test';

async function enterDemoApp(page: Page, role: 'Owner' | 'Helper' = 'Owner') {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload();
  await page.getByRole('button', { name: /Skip/i }).click();
  if (role === 'Helper') {
    await page.getByRole('button', { name: 'Helper' }).click();
  }
  await page.getByRole('button', { name: /Continue in Offline Demo Mode/i }).click();
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
}

test.describe('Weave Full E2E Audit', () => {
  test('Login screen tabs (Sign In, Create Org, Join Org) & validation', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.getByRole('button', { name: /Skip/i }).click();
    await expect(page.getByLabel(/Organization Code/i)).toBeVisible();
    await expect(page.getByLabel(/Username or Gmail/i)).toBeVisible();

    await page.getByRole('button', { name: 'Create Org' }).click();
    await expect(page.getByLabel(/Organization Name/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Create Organization/i })).toBeVisible();

    await page.getByRole('button', { name: 'Join Org' }).click();
    await expect(page.getByLabel(/Organization Code/i)).toBeVisible();
    await expect(page.getByText(/start as Helper for security/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Owner', exact: true })).toHaveCount(0);

    // Switch back to Sign In and check EN -> TE translation on login
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.getByRole('button', { name: 'తెలుగు' }).click();
    await expect(page.getByText(/వీవ్‌లో సైన్ ఇన్ చేయండి/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Balance: Sarees Given, Cash Received with PaidForSarees + Fill, Return / Cut & Summary', async ({
    page,
  }) => {
    await enterDemoApp(page);
    await page.getByRole('button', { name: 'Buyer', exact: true }).click();

    // Given 50 @ ₹400 = ₹20,000
    await page.getByLabel(/Sarees given/i).fill('50');
    await page.getByLabel(/Rate per saree/i).fill('400');
    await page.getByRole('button', { name: /Save Sarees Given/i }).click();
    await expect(page.getByTestId('owed-balance')).toHaveText('₹20,000');

    // Cash Received with PaidForSarees (optional) + Fill shortcut (10 × ₹400 = ₹4,000)
    await page.getByRole('button', { name: 'Cash Received' }).click();
    await page.getByLabel(/PaidForSarees \(optional\)/i).fill('10');
    await page.getByRole('button', { name: /Fill ₹4,000/i }).click();
    await expect(page.getByLabel(/Amount \(₹\)/i)).toHaveValue('4000');
    await page.getByRole('button', { name: /Save Cash Received/i }).click();
    await expect(page.getByTestId('owed-balance')).toHaveText('₹16,000');
    await expect(page.getByText(/Paid for: 10 sarees/i)).toBeVisible();

    // Return / Cut ₹2,000 -> ₹14,000
    await page.getByRole('button', { name: 'Return / Cut' }).click();
    await page.getByLabel(/Amount \(₹\)/i).fill('2000');
    await page.getByRole('button', { name: /Save Return \/ Cut/i }).click();
    await expect(page.getByTestId('owed-balance')).toHaveText('₹14,000');

    // Check exact saree breakdown on Balance & Home
    const balSummary = page.getByTestId('owed-buyer-saree-summary');
    await expect(balSummary).toContainText('Given: 50');
    await expect(balSummary).toContainText('Paid: 10');
    await expect(balSummary).toContainText('Deducted: 5');
    await expect(balSummary).toContainText('Pending: 35 sarees');

    await page.getByRole('button', { name: 'Home', exact: true }).click();
    await expect(page.getByTestId('home-owed-amount')).toHaveText('₹14,000');
    await expect(page.getByTestId('home-buyer-saree-summary')).toContainText('Paid: 10 sarees');
    await expect(page.getByTestId('home-buyer-saree-summary')).toContainText('Pending: 35 sarees');
  });

  test('Daily count, covering weaver switch, warp progress (12->15 & 58->60 finish button)', async ({
    page,
  }) => {
    await enterDemoApp(page);
    await page.getByRole('button', { name: 'Daily', exact: true }).click();

    const loom1 = page.getByTestId('loom-card-loom-1');
    await expect(loom1).toContainText('Warp 12/60');
    await expect(loom1).toContainText('Blue (3 of 6)');
    await expect(loom1).toContainText('3 sarees');

    await loom1.getByRole('button', { name: '3', exact: true }).click();
    await expect(loom1).toContainText('Warp 15/60');
    await expect(loom1).toContainText('Yellow (4 of 6)');
    await expect(loom1).toContainText('5 sarees');

    // Switch weaver on Loom 1 to Padma (covering weaver)
    await loom1.getByRole('button', { name: 'Raju' }).click();
    await loom1.getByRole('button', { name: 'Padma' }).click();
    await expect(loom1.getByRole('button', { name: 'Padma' })).toBeVisible();

    // Loom 2 starts at 58; tap 2 -> 60 -> drops /60 and shows Finish warp button
    const loom2 = page.getByTestId('loom-card-loom-2');
    await loom2.getByRole('button', { name: '2', exact: true }).click();
    await expect(loom2).toContainText('left: 0 to 2');
    await expect(loom2.getByRole('button', { name: 'Finish warp' })).toBeVisible();

    // Finish warp requires explicit confirmation
    await loom2.getByRole('button', { name: 'Finish warp' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Are you sure?');
    await page.getByRole('button', { name: /Yes, proceed/i }).click();
    await expect(loom2).toContainText('No active warp');
  });

  test('Weavers directory: add profile, search, filter, view history, mark left & re-hire', async ({
    page,
  }) => {
    await enterDemoApp(page);
    await page.getByRole('button', { name: 'Daily', exact: true }).click();
    const loom1 = page.getByTestId('loom-card-loom-1');
    await loom1.getByRole('button', { name: '4', exact: true }).click();

    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: 'Weavers', exact: true }).click();

    // Seeded Raju has unpaid advance warning & 4 sarees in history
    const raju = page.getByTestId('weaver-history-card-w-1');
    await expect(raju).toContainText('Pending advance: ₹1,500');
    await raju.getByRole('button', { name: 'View History' }).click();
    await expect(raju).toContainText('Recent daily counts');
    await expect(raju).toContainText('Loom 1');
    await expect(raju).toContainText('4 sarees');

    // Mark as Left -> Former filter shows Raju -> Re-hire
    await raju.getByRole('button', { name: 'Mark as Left' }).click();
    await page.getByRole('button', { name: /Yes, proceed/i }).click();
    await page.getByRole('button', { name: 'Former', exact: true }).click();
    await expect(raju).toContainText('Unpaid advance balance from previous work!');
    await raju.getByRole('button', { name: 'Re-hire' }).click();
    await page.getByRole('button', { name: /Yes, proceed/i }).click();
    await page.getByRole('button', { name: 'Active', exact: true }).click();
    await expect(raju).toContainText('Active');
  });

  test('Wages (R-6 exact), To Buy -> Expense -> Monthly Profit (R-7/R-8)', async ({ page }) => {
    await enterDemoApp(page);

    // Wages (read active Mon–Sun week-end month so test stays green on month-boundary weeks per R-8)
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: 'Weaver Wages', exact: true }).click();
    const weekRange = (await page.getByTestId('wage-week-range').textContent()) ?? '';
    const weekEndMonth = (weekRange.split('→')[1] ?? '').trim().slice(0, 7);
    await page.getByLabel('Raju Sarees').fill('7');
    await page.getByLabel('Raju Advance cut (₹)').fill('200');
    const rajuCard = page.getByTestId('wage-card-w-1');
    await expect(rajuCard).toContainText('₹2,450');
    await expect(rajuCard).toContainText('₹2,250');
    await rajuCard.getByRole('button', { name: 'Save week' }).click();

    // To Buy -> Mark Bought -> Expense
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: 'To Buy', exact: true }).click();
    await page.getByLabel(/Item to buy/i).fill('Zari Cone');
    await page.getByRole('button', { name: 'Add to list' }).click();
    await page.getByRole('button', { name: 'Mark Bought' }).click();
    await page.getByLabel(/Amount \(₹\)/i).fill('1000');
    await page.getByRole('button', { name: /Save & add expense/i }).click();

    // Spend reflects ₹1,000
    await page.getByRole('button', { name: 'Spend', exact: true }).click();
    await expect(page.getByTestId('expenses-month-total')).toHaveText('₹1,000');

    // Add Wages expense: Loom 1, Raju, 8 sarees @ ₹150 = ₹1,200
    await page.getByRole('button', { name: 'Wages', exact: true }).click();
    await page.getByLabel(/Loom/i).selectOption('loom-1');
    await page.getByLabel(/Sarees/i).fill('8');
    await page.getByLabel(/Rate \/ saree/i).fill('150');
    await expect(page.getByLabel(/Amount \(₹\)/i)).toHaveValue('1200');
    await page.getByRole('button', { name: /Save Expense/i }).click();
    await expect(page.getByTestId('expenses-month-total')).toHaveText('₹2,200');
    await expect(page.getByText(/Wages — Raju \(8 × ₹150\)/i)).toBeVisible();

    // Monthly Profit reflects R-7 & R-8 (if week crosses into next month, check both months accurately)
    const expMonth = await page.getByLabel('Month').inputValue();
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: 'Monthly Profit', exact: true }).click();
    if (weekEndMonth && weekEndMonth !== expMonth) {
      await expect(page.getByTestId('profit-total-costs')).toHaveText('₹2,200');
      await page.getByLabel('Month').fill(weekEndMonth);
      await expect(page.getByTestId('profit-total-costs')).toHaveText('₹2,450');
    } else {
      await expect(page.getByTestId('profit-total-costs')).toHaveText('₹4,650');
      await expect(page.getByTestId('profit-signed-value')).toHaveText('-₹4,650');
    }
  });

  test('Delete confirmation, Activity Log Helper filter, & CSV export', async ({ page }) => {
    await enterDemoApp(page, 'Helper');
    await page.getByRole('button', { name: 'Buyer', exact: true }).click();
    await page.getByLabel(/Sarees given/i).fill('10');
    await page.getByLabel(/Rate per saree/i).fill('400');
    await page.getByRole('button', { name: /Save Sarees Given/i }).click();
    await expect(page.getByTestId('owed-balance')).toHaveText('₹4,000');

    // Cancel preserves entry
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Are you sure?');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByTestId('owed-balance')).toHaveText('₹4,000');

    // Confirm soft-deletes
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: /Yes, proceed/i }).click();
    await expect(page.getByTestId('owed-balance')).toHaveText('₹0');

    // Activity log shows Helper & soft-deleted item
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: 'Activity Log', exact: true }).click();
    await page.getByRole('button', { name: 'Deleted only' }).click();
    await expect(page.getByText(/Soft-deleted/i)).toBeVisible();
    await expect(page.getByText('Helper', { exact: true }).first()).toBeVisible();

    // CSV download triggers cleanly
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export CSV' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^weave-export-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  test('Offline entry queues changes and auto-syncs on reconnect', async ({ page, context }) => {
    await enterDemoApp(page);
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));

    await page.getByRole('button', { name: 'Daily', exact: true }).click();
    await page.getByTestId('loom-card-loom-1').getByRole('button', { name: '2', exact: true }).click();

    await expect(page.getByRole('status')).toContainText(/Offline/i);
    await expect(page.getByRole('status')).toContainText(/pending to sync/i);

    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));

    await expect(page.getByText(/pending to sync/i)).toHaveCount(0);
  });

  test('Grand Dashboards (all 6 tabs), sample preview, and Bank Loan + EMI creation', async ({
    page,
  }) => {
    await enterDemoApp(page);
    await page.getByRole('button', { name: /Grand Dashboards & Bank Loans/i }).click();
    await expect(page.getByRole('heading', { name: /Executive Dashboards/i })).toBeVisible();

    // Load 6-month Mudireddypalli preview and check KPIs populate
    await page.getByRole('button', { name: /Load 6-Month Sample Preview/i }).click();
    await expect(page.getByTestId('dash-kpi-emis')).not.toHaveText('₹0');
    await expect(page.getByTestId('dash-kpi-earnings')).not.toHaveText('₹0');

    // Step through all 6 dashboard tabs
    for (const tabLabel of ['Earnings', 'Expenses', 'Wages', 'Bank Loans', 'Looms', 'Overview']) {
      await page.getByRole('tab', { name: tabLabel, exact: true }).click();
    }

    // Add a real Power Loom Bank Loan and pay an EMI
    await page.getByRole('tab', { name: 'Bank Loans', exact: true }).click();
    await page.getByRole('button', { name: /Add Bank Loan/i }).click();
    await page.getByLabel(/Bank \/ Lender Name/i).fill('Canara Loom Loan');
    await page.getByLabel(/Total Loan Amount/i).fill('200000');
    await page.getByLabel(/Monthly EMI/i).fill('7500');
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    await expect(page.getByText('Canara Loom Loan')).toBeVisible();
    const canaraCard = page.locator('article', { hasText: 'Canara Loom Loan' });
    await canaraCard.getByRole('button', { name: 'Pay EMI' }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(canaraCard).toContainText('Paid this month');
  });

  test('360px small Android audit: zero horizontal overflow & zero console errors in EN & TE', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore offline font CDN fetch failures inside the test sandbox
        if (!text.includes('ERR_NAME_NOT_RESOLVED')) {
          consoleErrors.push(text);
        }
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 360, height: 800 });
    await enterDemoApp(page);

    const nav = page.getByRole('navigation', { name: 'Primary' });

    const checkNoOverflow = async (label: string) => {
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `Horizontal overflow on ${label}: ${overflow.scrollWidth} > ${overflow.innerWidth}`
      ).toBeLessThanOrEqual(overflow.innerWidth + 1);
    };

    const navChecks = [
      { type: 'bottom', en: 'Home', te: 'హోమ్' },
      { type: 'bottom', en: 'Buyer', te: 'వ్యాపారి' },
      { type: 'bottom', en: 'Daily', te: 'రోజువారీ' },
      { type: 'bottom', en: 'Spend', te: 'ఖర్చులు' },
      { type: 'more', en: 'Dashboards', te: 'డ్యాష్‌బోర్డ్‌లు' },
      { type: 'more', en: 'Bank Loans', te: 'బ్యాంక్ లోన్లు' },
      { type: 'more', en: 'Weavers', te: 'కార్మికులు' },
      { type: 'more', en: 'Weaver Wages', te: 'నేత కూలీలు' },
      { type: 'more', en: 'To Buy', te: 'కొనవలసినవి' },
      { type: 'more', en: 'Monthly Profit', te: 'నెలవారీ లాభం' },
      { type: 'more', en: 'Looms', te: 'మగ్గాలు' },
      { type: 'more', en: 'Activity Log', te: 'కార్యాచరణ' },
    ];

    // Check English on all 10 screens
    for (const s of navChecks) {
      if (s.type === 'more') {
        await nav.getByRole('button', { name: 'More', exact: true }).click();
        await page.getByRole('dialog').getByRole('button', { name: s.en, exact: true }).click();
      } else {
        await nav.getByRole('button', { name: s.en, exact: true }).click();
      }
      await checkNoOverflow(`EN:${s.en}`);
    }

    // Switch to Telugu and dark mode, check all 10 screens
    await page.getByRole('button', { name: 'EN / తె' }).click();
    await page.getByRole('button', { name: /డార్క్ మోడ్/i }).click();

    for (const s of navChecks) {
      if (s.type === 'more') {
        await nav.getByRole('button', { name: 'మరిన్ని', exact: true }).click();
        await page.getByRole('dialog').getByRole('button', { name: s.te, exact: true }).click();
      } else {
        await nav.getByRole('button', { name: s.te, exact: true }).click();
      }
      await checkNoOverflow(`TE:${s.en}`);
    }

    expect(pageErrors, `Page errors: ${pageErrors.join('; ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([]);
  });
});
