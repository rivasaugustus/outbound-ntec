import { test, expect } from '@playwright/test'

// B1c on the gallery (CI can't log in): Ana has a photo, Bruno's fails to load, Carla has none.

test('avatar: Google photo when there is one, initials when missing or broken', async ({ page }) => {
  await page.goto('/componentes')
  const avatars = page.getByTestId('avatars')
  await avatars.scrollIntoViewIfNeeded() // the photos load lazily
  const photo = avatars.locator('img[data-avatar="photo"]')
  await expect(photo).toHaveCount(1, { timeout: 15000 })
  await expect(photo).toHaveAttribute('referrerpolicy', 'no-referrer')
  await expect.poll(() => photo.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
  await expect(avatars).toContainText('BL') // broken photo → initials
  await expect(avatars).toContainText('CN') // no photo → initials
  await expect(avatars).not.toContainText('AR')
})

test('avatar: the same photo shows on the screens (Competição ranking)', async ({ page }) => {
  await page.goto('/componentes')
  const ranking = page.getByRole('region', { name: 'Competição', exact: true })
  const ana = ranking.getByRole('listitem').filter({ hasText: 'Ana Ribeiro' }).first()
  await ana.scrollIntoViewIfNeeded()
  await expect(ana.locator('img[data-avatar="photo"]')).toHaveCount(1, { timeout: 15000 })
})
