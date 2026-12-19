import { expect, test } from '@playwright/test';

test.describe('ExamMastery Full End-to-End Flow', () => {
  test('supports demo mode inspection, source upload, invalid-file error, and mocked AI Studio generation to Practice', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Settings & Demo Mode check
    await page.goto('/settings');
    await expect(
      page.getByRole('heading', { name: 'Settings & Environment Config' })
    ).toBeVisible();
    await expect(page.getByText(/API Live \(demo\)/i).first()).toBeVisible();

    // 2. Upload real TXT source on /sources
    await page.goto('/sources');
    await page.getByRole('button', { name: /Upload PDF \/ TXT \/ MD/i }).click();

    await page.getByLabel(/Choose File/i).setInputFiles({
      name: 'optics-notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        'Thin lens equation relates 1/f = 1/v - 1/u with Cartesian sign convention where distances along incident ray are positive. Magnification m = v/u for lenses.'
      ),
    });
    await page.getByLabel(/Optional Title/i).fill('Ray Optics Formula Notes');
    await page.getByRole('button', { name: /Upload & Extract/i }).click();

    await expect(page.getByRole('status')).toContainText(
      /Uploaded "Ray Optics Formula Notes"/i
    );

    // Verify invalid upload shows honest error (text too short)
    await page.getByRole('button', { name: /Upload PDF \/ TXT \/ MD/i }).click();
    await page.getByLabel(/Choose File/i).setInputFiles({
      name: 'tiny.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('short'),
    });
    await page.getByRole('button', { name: /Upload & Extract/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    // 3. Open uploaded source in AI Studio & generate mocked quiz
    const studioLinks = page.getByRole('link', { name: /Open in Studio/i });
    await studioLinks.first().click();
    await expect(page).toHaveURL(/\/ai-studio/);

    // Ensure Mock Provider is selected so no external AI key is required
    await page.getByLabel(/Select AI provider/i).selectOption('mock');
    await page.getByRole('button', { name: /Practice Question Drill/i }).click();
    await page.getByRole('button', { name: /Generate Practice Question Drill/i }).click();

    await expect(page.getByText(/Preview, Edit & Save Draft/i)).toBeVisible();
    await expect(
      page.getByText(/AI-generated—verify before studying/i).first()
    ).toBeVisible();

    // Edit draft title, save to workspace, and open in Practice
    await page.getByRole('button', { name: /Edit Draft/i }).click();
    const titleInput = page.getByLabel(/Edit draft title/i);
    await titleInput.fill('E2E Optics Mock Drill');
    await page.getByRole('button', { name: /Save to Workspace/i }).click();

    await expect(page.getByRole('status')).toContainText(/E2E Optics Mock Drill/i);
    await page.getByRole('link', { name: /Open Practice Question Drill/i }).click();
    await expect(page).toHaveURL(/\/practice/);
    await expect(page.getByText(/E2E Optics Mock Drill/i).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('completes Practice quiz, timed Mock Test with reload recovery, Results, Mistake Revision, and Reports', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Practice Quiz with confidence + bookmark + auto-saved mistake
    await page.goto('/practice');
    await page.getByRole('button', { name: /Bookmark$/i }).click();
    await expect(page.getByRole('button', { name: /Bookmarked$/i })).toBeVisible();

    await page.getByRole('button', { name: /Guessing/i }).click();
    await page.getByRole('radio').first().click();
    await page.getByRole('button', { name: /Check Answer/i }).click();

    await expect(
      page.getByText(/Automatically saved to Mistake Notebook/i)
    ).toBeVisible();

    // Finish Practice and review on Results page
    await page.getByRole('button', { name: /Finish Practice/i }).click();
    await page.getByRole('link', { name: /View Attempt Breakdown/i }).click();

    await expect(page).toHaveURL(/\/results/);
    await expect(
      page.getByRole('heading', { name: /Test Results & Mark-Loss Review/i })
    ).toBeVisible();
    await expect(page.getByText(/Chapter-Wise Performance/i)).toBeVisible();

    // 2. Timed Mock Test + reload recovery + confirmation dialog
    await page.goto('/mock-tests');
    const durationInput = page.getByLabel(/Mock duration minutes/i);
    await durationInput.fill('2');
    await page.getByRole('button', { name: /Start Custom Mock/i }).click();

    await page.getByRole('radio').first().click();
    await page.getByRole('button', { name: /Mark for Review/i }).click();

    // Reload page -> verify attempt recovery
    await page.reload();
    await expect(
      page.getByText(/Recovered your in-progress mock attempt/i)
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Flagged/i })).toBeVisible();

    // Open confirm modal, test Escape key close, then submit
    await page.getByRole('button', { name: /Submit & View Results/i }).click();
    await expect(
      page.getByRole('dialog', { name: /Confirm mock test submission/i })
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('dialog', { name: /Confirm mock test submission/i })
    ).toBeHidden();

    await page.getByRole('button', { name: /Submit & View Results/i }).click();
    await page.getByRole('button', { name: /Confirm & Submit/i }).click();
    await expect(page).toHaveURL(/\/results/);

    // 3. Mistake Notebook -> Personalized Revision Test
    await page.goto('/mistakes');
    await page.getByRole('button', { name: /Start Personalized Revision Test/i }).click();
    await expect(
      page.getByLabel(/Personalized mistake revision test/i)
    ).toBeVisible();
    await page.getByRole('radio').nth(1).click();
    await page.getByRole('button', { name: /Check & Record Revision/i }).click();
    await expect(
      page.getByText(/Consecutive streak advanced|streak reset/i)
    ).toBeVisible();

    // 4. Reports page
    await page.goto('/reports');
    await expect(
      page.getByRole('button', { name: /Print Performance Report/i })
    ).toBeVisible();
    await expect(
      page.getByText(/Recommended Revision Priorities \(Code-Computed\)/i)
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('renders mobile (375x812) and tablet (768x1024) viewports without horizontal overflow', async ({
    page,
  }) => {
    const routesToCheck = ['/', '/sources', '/ai-studio', '/practice', '/mock-tests', '/reports'];

    await page.setViewportSize({ width: 375, height: 812 });
    for (const route of routesToCheck) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Mobile overflow on ${route}`).toBeLessThanOrEqual(1);
    }

    await page.setViewportSize({ width: 768, height: 1024 });
    for (const route of ['/', '/ai-studio', '/mock-tests']) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Tablet overflow on ${route}`).toBeLessThanOrEqual(1);
    }
  });
});
