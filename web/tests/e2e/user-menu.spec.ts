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

// Each person picks "consultor" or "consultora" for their own messages, from the account menu.
test('account menu saves the gender used in the messages', async ({ page }) => {
  let sent: unknown = null
  await page.route('**/api/members/me', async (route) => {
    sent = route.request().postDataJSON()
    await route.fulfill({ json: { gender: 'FEMININO' } })
  })
  await page.goto('/componentes')
  const rail = page.getByTestId('user-menu-rail')
  await rail.scrollIntoViewIfNeeded()
  const menu = page.getByRole('menu')
  await expect(async () => {
    await rail.getByRole('button', { name: /menu da conta/ }).click()
    await expect(menu).toBeVisible({ timeout: 1000 })
  }).toPass()

  await expect(menu.getByRole('tab', { name: 'consultor', exact: true })).toHaveAttribute('aria-selected', 'true')
  await menu.getByRole('tab', { name: 'consultora' }).click()
  await expect(menu.getByRole('tab', { name: 'consultora' })).toHaveAttribute('aria-selected', 'true')
  await expect.poll(() => sent).toEqual({ gender: 'FEMININO' })
  await expect(page.getByText(/você aparece como consultora/)).toBeVisible()
})
