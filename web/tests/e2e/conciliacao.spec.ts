import { test, expect } from '@playwright/test'

// Gallery-based (CI can't log in) + the real /conciliacao redirect.

test('conciliacao redirects a logged-out visitor to login', async ({ page }) => {
  await page.goto('/conciliacao')
  await expect(page).toHaveURL(/\/login$/)
})

test('reconciliation card: levels, no hunter, no suggestions', async ({ page }) => {
  await page.goto('/componentes')
  const rafael = page.getByRole('region', { name: 'Conciliar Rafael Teixeira · Grupo Ferraz Alimentos' })
  await expect(rafael.getByText('Semelhança alta')).toBeVisible()
  await expect(rafael.getByText('Semelhança baixa')).toBeVisible()
  await expect(rafael.getByText('Diego Souza').first()).toBeVisible()
  // the hunter can still be changed while the AT is in the queue
  await expect(rafael.getByLabel('Definir hunter de Rafael Teixeira · Grupo Ferraz Alimentos')).toHaveValue('d')
  const bianca = page.getByRole('region', { name: 'Conciliar Bianca Moura · Clínica Vida' })
  await expect(bianca.getByText('não identificado no card (@bia.m)')).toBeVisible()
  await expect(bianca.getByLabel('Definir hunter de Bianca Moura · Clínica Vida')).toBeVisible()
  await expect(bianca.getByText('Nenhuma abordagem com nome parecido')).toBeVisible()
})

test('indicação / e-mail: only with a hunter, with confirmation', async ({ page }) => {
  await page.goto('/componentes')
  const bianca = page.getByRole('region', { name: 'Conciliar Bianca Moura · Clínica Vida' })
  await expect(bianca.getByRole('button', { name: 'Marcar AT de Bianca Moura · Clínica Vida como indicação' })).toBeDisabled()
  await expect(bianca.getByText('Defina o hunter antes')).toBeVisible()
  const rafael = page.getByRole('region', { name: 'Conciliar Rafael Teixeira · Grupo Ferraz Alimentos' })
  await expect(rafael.getByRole('button', { name: 'Marcar AT de Rafael Teixeira · Grupo Ferraz Alimentos como marcada por e-mail' })).toBeEnabled()
})

test('linking asks for confirmation (no undo toast)', async ({ page }) => {
  await page.goto('/componentes')
  await page.getByRole('region', { name: 'Conciliar Rafael Teixeira · Grupo Ferraz Alimentos' }).getByRole('button', { name: 'Vincular a Rafael Teixeira' }).click()
  const dialog = page.getByRole('dialog', { name: 'Vincular a AT a esta abordagem?' })
  await expect(dialog.getByText('Não dá para desfazer pela plataforma')).toBeVisible()
  await dialog.getByRole('button', { name: 'Voltar' }).click()
  await expect(dialog).toBeHidden()
})
