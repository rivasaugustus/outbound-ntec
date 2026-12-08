import { test, expect } from '@playwright/test'

// CI can't log in with Google: the real /contatos is checked for the redirect, and the screen's
// components are exercised in the gallery (/componentes, open outside production) with sample data.

test('contatos redirects a logged-out visitor to login', async ({ page }) => {
  await page.goto('/contatos')
  await expect(page).toHaveURL(/\/login$/)
})

test('contatos table: selection drives the bulk bar', async ({ page }) => {
  await page.goto('/componentes')
  // the contacts table: the one with a "Cadência" column (other gallery tables may mention "em cadência")
  const table = page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'Cadência', exact: true }) })
  await expect(table).toBeVisible()
  await expect(table.getByText('sem empresa')).toBeVisible()
  await expect(table.getByText('Owner da Operação · sugerida')).toBeVisible()

  const bulk = page.getByRole('region', { name: 'Ações em lote' })
  await expect(bulk).toContainText('1 selecionado')
  await table.getByRole('checkbox', { name: 'Selecionar Leticia Moraes' }).check()
  await expect(bulk).toContainText('2 selecionados')
  await expect(bulk.getByRole('button', { name: 'Selecionar todos os 312 do filtro' })).toBeVisible()
  await bulk.getByRole('button', { name: 'Limpar seleção' }).click()
  await expect(bulk).toBeHidden()
})

test('contact drawer: timeline and the "sem empresa" cadence hint', async ({ page }) => {
  await page.goto('/componentes')
  await expect(page.getByText('modelo IN02 v2 · cumprido atrasado (previsto 21/11)')).toBeVisible()
  await expect(page.getByText('Ciclo 26.1 · Carla Nunes')).toBeVisible()
  await page.locator('#cd-company').selectOption({ label: 'Hospital Santa Aurora' })
  await expect(page.getByText('Ao salvar, a cadência deste contato começa hoje.')).toBeVisible()
})
