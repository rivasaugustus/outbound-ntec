import { test, expect } from '@playwright/test'

// Gallery-based (CI can't log in) + the real /painel redirect.

test('painel redirects a logged-out visitor to login', async ({ page }) => {
  await page.goto('/painel')
  await expect(page).toHaveURL(/\/login$/)
})

test('painel: pace, cards, late hunters and prospection', async ({ page }) => {
  await page.goto('/componentes')
  const panel = page.getByRole('region', { name: 'Painel semanal' })
  const pace = panel.getByRole('region', { name: 'Ritmo da meta de ATs' })
  await expect(pace.getByRole('img', { name: '6 de 12 ATs' })).toBeVisible()
  await expect(pace.getByText('Faltam 6 · 3 dias úteis')).toBeVisible()
  await expect(panel.getByRole('link', { name: /Na fila de conciliação/ })).toHaveAttribute('href', '/conciliacao')
  await expect(panel.getByText('Nota 8,9 · 3 ATs marcadas')).toBeVisible()
  const late = panel.getByRole('list', { name: 'Hunters com atraso' })
  await expect(late.getByRole('listitem').first()).toContainText('Bruno Lima')
  await expect(late.getByRole('listitem').first()).toContainText('Alta')
  // the ingressante has no company target
  const prospection = panel.getByRole('list', { name: 'Prospecção por hunter' })
  await expect(prospection.getByText('Júlia Alves')).toHaveCount(0)
  await expect(prospection.getByText('7 de 10')).toBeVisible()
})

test('painel: reply rates switch between step, channel and template', async ({ page }) => {
  await page.goto('/componentes')
  const panel = page.getByRole('region', { name: 'Painel semanal' })
  const steps = panel.getByRole('table', { name: 'Taxa de resposta por passo' })
  await expect(steps.getByText('Conexão')).toBeVisible()
  await expect(steps.getByText('3 respostas (2 positivas), sem toque como base')).toBeVisible()
  await panel.getByRole('tab', { name: 'Por canal' }).click()
  await expect(panel.getByRole('table', { name: 'Taxa de resposta por canal' }).getByText('LinkedIn')).toBeVisible()
  await panel.getByRole('tab', { name: 'Por modelo' }).click()
  await expect(panel.getByRole('table', { name: 'Taxa de resposta por modelo' }).getByText('IN01 v2')).toBeVisible()
})
