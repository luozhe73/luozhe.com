import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 844 } });

test('the static English About page exposes biography, real links, and canonical metadata', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'About Luo Zhe' }).click();
  await expect(page.getByRole('heading', { name: 'Luo Zhe', level: 1 })).toBeVisible();
  await expect(page.getByText('Full-stack engineer building with AI')).toBeVisible();
  await expect(page.getByText('Streaming video', { exact: true })).toBeVisible();
  await expect(page.getByText('Computer Science', { exact: true })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://luozhe73.cv/about',
  );
  const profile = JSON.parse(await page.locator('script[type="application/ld+json"]').innerHTML());
  expect(profile.isPartOf).toEqual({ '@id': 'https://luozhe73.cv/#website' });
  expect(profile.mainEntity.alternateName).toEqual(['luozhe73', 'rneg2XsMsl23074']);
  expect(profile.mainEntity.sameAs).toEqual([
    'https://github.com/luozhe73',
    'https://x.com/rneg2XsMsl23074',
  ]);

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('link[hreflang]')).toHaveCount(0);

  const flagshipLinks = page.locator('.about-flagship');
  await expect(flagshipLinks).toHaveCount(2);
  await expect(flagshipLinks.nth(0)).toHaveAttribute('href', 'https://x.com/rneg2XsMsl23074');
  await expect(flagshipLinks.nth(1)).toHaveAttribute('href', 'https://github.com/luozhe73');

  const additionalLinks = page.locator('.about-link-row');
  await expect(additionalLinks).toHaveCount(1);
  await expect(additionalLinks.nth(0)).toHaveAttribute(
    'href',
    'https://github.com/luozhe73/luozhe.com',
  );

  await expect(page.locator('.about-footer-links a')).toHaveCount(2);
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Explore studio' })).toHaveAttribute('href', '/');

  expect(await page.locator('html').evaluate((html) => html.scrollWidth === html.clientWidth)).toBe(
    true,
  );

  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  const urls = await sitemap.text();
  expect(urls).toContain('https://luozhe73.cv/about');
  expect(urls).not.toContain('/zh/about');
  const robots = await request.get('/robots.txt');
  expect(await robots.text()).toContain('Sitemap: https://luozhe73.cv/sitemap.xml');
  const llms = await request.get('/llms.txt');
  const llmsText = await llms.text();
  expect(llmsText).toContain('https://luozhe73.cv/about');
  expect(llmsText).toContain('https://x.com/rneg2XsMsl23074');
  expect(llmsText).toContain('https://github.com/luozhe73');
});
