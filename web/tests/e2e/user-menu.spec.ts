import { test, expect } from '@playwright/test'

// The account menu sits in the rail, which clips overflow: the panel must open beside it, whole and clickable.
test('account menu opens fully visible outside the rail, closes on Escape and outside click', async ({ page }) => {
  await page.goto('/componentes')
  const rail = page.getByTestId('user-menu-rail')
  await rail.scrollIntoViewIfNeeded()
  const button = rail.getByRole('button', { name: /menu da conta/ })
  const menu = page.getByRole('menu')

  await expect(async () => {
    await button.click()
    await expect(menu).toBeVisible({ timeout: 1000 })
  }).toPass()

  await expect(menu).toBeInViewport({ ratio: 1 })
  await expect(menu.getByRole('button', { name: /Sair/ })).toBeInViewport({ ratio: 1 })
  const railBox = (await rail.boundingBox())!
  const menuBox = (await menu.boundingBox())!
  expect(menuBox.x + menuBox.width).toBeGreaterThan(railBox.x + railBox.width + 100) // reaches well past the rail: not clipped by it
  await expect(menu).toContainText('gabriel.lima@polijunior.com.br')

  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()

  await button.click()
  await expect(menu).toBeVisible()
  await page.getByRole('heading', { name: 'Componentes', level: 1 }).click()
  await expect(menu).toBeHidden()
})
