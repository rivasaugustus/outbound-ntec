import { test, expect } from '@playwright/test'

// CI can't log in with Google, so e2e covers the logged-out flows; the logged-in sidebar and
// redirects are covered by unit tests (tests/unit/lib/nav.test.ts, route-guard.test.ts).

test('home redirects a logged-out visitor to the login page', async ({ page }) => {
  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible()
})

test('protected pages redirect to login', async ({ page }) => {
  for (const path of ['/inicio', '/envios', '/ciclos', '/aguardando']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/login$/)
  }
})

test('login shows the error that came back from Google', async ({ page }) => {
  await page.goto('/login?error=FORBIDDEN&error_description=Use%20um%20e-mail%20%40polijunior.com.br')
  // filter: Next.js also renders a hidden role="alert" route announcer
  await expect(page.getByRole('alert').filter({ hasText: 'Use um e-mail @polijunior.com.br' })).toBeVisible()
})
