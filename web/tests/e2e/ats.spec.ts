import { test, expect } from '@playwright/test'

// Gallery-based (CI can't log in) + the real /ats redirect.

test('ats redirects a logged-out visitor to login', async ({ page }) => {
  await page.goto('/ats')
  await expect(page).toHaveURL(/\/login$/)
})

test('ats table: strip, moved AT, queue badge and raw logins', async ({ page }) => {
  await page.goto('/componentes')
  const panel = page.getByRole('region', { name: 'ATs' }).or(page.locator('section', { has: page.getByRole('heading', { name: 'ATs', exact: true }) })).first()
  await expect(panel.getByText('ATs marcadas')).toBeVisible()
  const lucas = panel.getByRole('row', { name: /Lucas Ferreira/ })
  await expect(lucas.getByText('era 20/11')).toBeVisible()
  await expect(lucas.getByText('AT Diag. Realizada')).toBeVisible()
  const pedro = panel.getByRole('row', { name: /Pedro Antunes/ })
  await expect(pedro.getByText('Na fila de conciliação')).toBeVisible()
  await expect(pedro.getByText('@carla.m')).toBeVisible()
})

test('ats drawer: Pipedrive lock and the history with reasons and stage names', async ({ page }) => {
  await page.goto('/componentes')
  await page.getByRole('button', { name: 'Abrir AT de Lucas Ferreira' }).click()
  const drawer = page.getByRole('dialog', { name: 'Lucas Ferreira' })
  await expect(drawer.getByText('o status vem de lá')).toBeVisible()
  await expect(drawer.getByText('Remarcada: 20/11 às 15:00 → 25/11 às 15:00')).toBeVisible()
  await expect(drawer.getByText('Remarcada no Pipedrive · pelo Pipedrive')).toBeVisible()
  await expect(drawer.getByText('Etapa no Pipedrive: AT Diag. Realizada')).toBeVisible()
  await expect(drawer.getByText('#94413')).toBeVisible()
})
