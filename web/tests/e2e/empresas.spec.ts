import { test, expect } from '@playwright/test'

// CI can't log in with Google: the screen's components are exercised in the gallery (/componentes).

test('empresas redirects a logged-out visitor to login', async ({ page }) => {
  await page.goto('/empresas')
  await expect(page).toHaveURL(/\/login$/)
})

test('empresas: the hunter picks the week, and can move companies to another week', async ({ page }) => {
  await page.goto('/componentes')
  const register = page.getByRole('button', { name: /^Cadastrar \d+ empresas?$/ })
  await page.locator('#emp-s').selectOption({ label: 'Saúde' })
  // no week preselected: registering waits for the choice
  const week = page.locator('#emp-w')
  await expect(week).toHaveValue('')
  await expect(register).toBeDisabled()
  await week.selectOption('w7')
  await expect(register).toBeEnabled()

  await expect(page.getByRole('region', { name: 'Mover empresas' })).toBeHidden()
  await page.getByRole('checkbox', { name: 'Selecionar todas de S08' }).check()
  const bar = page.getByRole('region', { name: 'Mover empresas' })
  await expect(bar).toContainText('2 selecionadas')
  await expect(bar.getByRole('button', { name: 'Mover', exact: true })).toBeDisabled()
  await bar.getByLabel('Mover para').selectOption('w7')
  await bar.getByRole('button', { name: 'Mover', exact: true }).click()
  await expect(bar).toBeHidden()
})
