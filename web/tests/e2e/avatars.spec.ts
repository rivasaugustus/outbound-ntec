import { test, expect } from '@playwright/test'

// B1c on the gallery (CI can't log in): Ana has an inline photo, Diego a Google URL (served here),
// Bruno's fails to load, Carla has none.

// 1×1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

test.beforeEach(async ({ page }) => {
  await page.route('https://lh3.googleusercontent.com/**', (r) => r.fulfill({ contentType: 'image/png', body: PNG }))
})

test('avatar: Google photo when there is one, initials when missing or broken', async ({ page }) => {
  await page.goto('/componentes')
  const avatars = page.getByTestId('avatars')
  await avatars.scrollIntoViewIfNeeded() // the photos load lazily
  const photos = avatars.locator('img[data-avatar="photo"]')
  await expect(photos).toHaveCount(2, { timeout: 15000 })
  const google = avatars.locator('img[src^="https://lh3.googleusercontent.com/"]')
  await expect(google).toHaveAttribute('referrerpolicy', 'no-referrer')
  for (const img of [photos.first(), google]) {
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { timeout: 15000 }).toBe(true)
  }
  await expect(avatars).toContainText('BL', { timeout: 15000 }) // broken photo → initials
  await expect(avatars).toContainText('CN', { timeout: 15000 }) // no photo → initials
  await expect(avatars).not.toContainText('AR')
  await expect(avatars).not.toContainText('DS')
})

test('avatar: the same photo shows on the screens (Competição ranking)', async ({ page }) => {
  await page.goto('/componentes')
  const ranking = page.getByRole('region', { name: 'Competição', exact: true })
  const ana = ranking.getByRole('listitem').filter({ hasText: 'Ana Ribeiro' }).first()
  await ana.scrollIntoViewIfNeeded()
  await expect(ana.locator('img[data-avatar="photo"]')).toHaveCount(1, { timeout: 15000 })
})
