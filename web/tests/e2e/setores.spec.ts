import { test, expect } from '@playwright/test'

// Gallery-based (CI can't log in): the sector pain ([DOR_DO_SETOR], A3b) shows under each name;
// a subsector without its own says it uses the sector's.

test('setores: pain text per sector and subsector', async ({ page }) => {
  await page.goto('/componentes')
  await expect(page.getByText('a fila de atendimento sem previsibilidade')).toBeVisible()
  await expect(page.getByText('a ocupação de leitos controlada em planilha')).toBeVisible()
  await expect(page.getByText('Dor: a do setor')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Dor de Clínicas' })).toBeVisible()
})
