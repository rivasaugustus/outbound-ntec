import { test, expect } from '@playwright/test'

// Gallery-based (CI can't log in) + the real /evolucao redirect.

test('evolucao redirects a logged-out visitor to login', async ({ page }) => {
  await page.goto('/evolucao')
  await expect(page).toHaveURL(/\/login$/)
})

test('evolucao team: AT chart with target, tooltip by keyboard, deltas and the table', async ({ page }) => {
  await page.goto('/componentes')
  const evo = page.getByRole('region', { name: 'Evolução' })
  await expect(evo.getByRole('heading', { name: 'ATs por semana: meta batida em 2 de 4 semanas fechadas' })).toBeVisible()
  await expect(evo.getByRole('img', { name: 'ATs por semana: 7, 9, 12, 10, 6' })).toBeVisible()
  // keyboard reading: focus shows the last week, arrow left goes back one
  const reader = evo.getByRole('group', { name: /^ATs por semana: 7, 9, 12, 10, 6\. Use as setas/ })
  await reader.focus()
  await expect(evo.getByRole('status').filter({ hasText: 'S05 · parcial · 6 ATs' })).toBeVisible()
  await reader.press('ArrowLeft')
  await expect(evo.getByRole('status').filter({ hasText: 'S04 · 10 ATs' })).toBeVisible()
  await expect(evo.getByText('−7 p.p. vs. S04')).toBeVisible() // on time 83% vs 90%
  await evo.getByText('Ver tabela').click()
  await expect(evo.getByRole('table', { name: 'Evolução por semana' }).getByText('10,0% (30/300)').first()).toBeVisible()
})

test('evolucao per hunter: one chart each; companies leave out the ingressante', async ({ page }) => {
  await page.goto('/componentes')
  const evo = page.getByRole('region', { name: 'Evolução' })
  await expect(evo.getByRole('img', { name: '% de toques no dia: Júlia Alves' })).toBeVisible()
  await evo.getByRole('tab', { name: 'Empresas' }).click()
  await expect(evo.getByRole('img', { name: 'Empresas por semana: Bruno Lima' })).toBeVisible()
  await expect(evo.getByRole('img', { name: 'Empresas por semana: Júlia Alves' })).toHaveCount(0)
})
