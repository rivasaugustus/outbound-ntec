import { test, expect } from '@playwright/test'

// Gallery-based (CI can't log in) + the real /retomadas redirect.

test('retomadas redirects a logged-out visitor to login', async ({ page }) => {
  await page.goto('/retomadas')
  await expect(page).toHaveURL(/\/login$/)
})

test('retomada cards: due today vs late, reason, next round', async ({ page }) => {
  await page.goto('/componentes')
  const sofia = page.getByRole('article', { name: 'Sofia Martins' })
  await expect(sofia.getByText('Retomar hoje')).toBeVisible()
  await expect(sofia.getByText('Pediu para falar depois das férias.')).toBeVisible()
  await expect(sofia.getByRole('button', { name: 'Recomeçar cadência (rodada 2)' })).toBeVisible()
  const renato = page.getByRole('article', { name: 'Renato Alves' })
  await expect(renato.getByText('Retomar: atrasada 3 dias')).toBeVisible()
  await expect(renato.getByText('cadência concluída')).toBeVisible()
})

test('quadro: one column per step; missing data blocks "Enviado"; a sent card shows it', async ({ page }) => {
  await page.goto('/componentes')
  const board = page.getByRole('list', { name: 'Quadro do dia' })
  await expect(board.getByRole('listitem', { name: 'LinkedIn 1: 2' })).toBeVisible()
  await expect(board.getByRole('listitem', { name: 'WhatsApp 1: 1' })).toBeVisible()
  await expect(board.getByRole('article', { name: 'Lucas Ferreira' }).getByRole('button', { name: 'Enviado' })).toBeDisabled()
  await expect(board.getByRole('article', { name: 'Rafael Duarte' }).getByRole('button', { name: 'Enviado' })).toBeEnabled()
  await expect(board.getByRole('article', { name: 'Patrícia Gomes' }).getByText('Enviado')).toBeVisible()
})
