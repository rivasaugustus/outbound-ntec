import { test, expect } from '@playwright/test'

// Gallery-based (CI can't log in) + the real redirects.

for (const path of ['/hunters', '/competicao', '/testes-ab']) {
  test(`${path} redirects a logged-out visitor to login`, async ({ page }) => {
    await page.goto(path)
    await expect(page).toHaveURL(/\/login$/)
  })
}

test('hunters: week table with situation and replies; the drawer shows the evolution', async ({ page }) => {
  await page.goto('/componentes')
  const sec = page.getByRole('region', { name: 'Hunters', exact: true })
  const table = sec.getByRole('table', { name: 'Hunters da semana' })
  await expect(table.getByRole('row').nth(1)).toContainText('Bruno Lima')
  await expect(table.getByRole('row').nth(1)).toContainText('Abaixo')
  await expect(table.getByRole('row').filter({ hasText: 'Júlia Alves' })).toContainText('não prospecta')
  await expect(table.getByRole('row').filter({ hasText: 'Ana Ribeiro' })).toContainText('6 (2 pos.)')
  const drawer = page.getByRole('dialog', { name: 'Ana Ribeiro' })
  // first interaction after server HTML: retry until React has hydrated (WebKit)
  await expect(async () => {
    await table.getByRole('button', { name: /Ana Ribeiro/ }).click()
    await expect(drawer).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15000 })
  await expect(drawer.getByRole('img', { name: 'ATs por semana: S01 2, S02 3, S03 3' })).toBeVisible()
  await expect(drawer.getByText('8 ATs no ciclo · 3 nesta semana.')).toBeVisible()
  await expect(drawer.getByRole('link', { name: 'Ver em ATs' })).toHaveAttribute('href', '/ats')
  await drawer.getByRole('button', { name: 'Fechar' }).click()
  await expect(drawer).toHaveCount(0)
})

test('competicao: hero, cycle ranking, week results and the weights dialog', async ({ page }) => {
  await page.goto('/componentes')
  const sec = page.getByRole('region', { name: 'Competição', exact: true })
  const hero = sec.getByRole('region', { name: 'Hunter da semana' })
  await expect(hero.getByRole('heading', { name: 'Bruno Lima' })).toBeVisible()
  await expect(hero.getByText('25,9')).toBeVisible()
  const ranking = sec.getByRole('list', { name: 'Ranking do ciclo' })
  await expect(ranking.getByRole('listitem').first()).toContainText('Bruno Lima')
  await expect(ranking.getByRole('listitem').first()).toContainText('30,6')
  // opens on the week waiting for the LO (S02), not on the one that just started (S03, still in the picker)
  await expect(sec.getByRole('table', { name: 'Ranking de S02' })).toBeVisible()
  await expect(sec.getByRole('combobox', { name: 'Semana' }).locator('option', { hasText: 'S03' })).toHaveCount(1)
  const s1 = sec.getByRole('table', { name: 'Ranking de S01' })
  await expect(async () => {
    await sec.getByRole('combobox', { name: 'Semana' }).selectOption({ label: 'S01 · 07/12 a 13/12 · Ana Ribeiro · fechada' })
    await expect(s1).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15000 })
  // spec §6 columns: raw and smoothed attendance, F with 3 decimals
  await expect(s1.getByRole('row').nth(1)).toContainText('75,0%')
  await expect(s1.getByRole('row').nth(1)).toContainText('77,3%')
  await expect(s1.getByRole('row').nth(1)).toContainText('0,943')
  await expect(s1.getByRole('row').nth(1)).toContainText('16,1')
  // S01 was closed by the LO: official, can be reopened
  await expect(sec.getByRole('status', { name: 'Situação de S01' })).toContainText('Fechada por Lia Moura em 15/12')
  await expect(sec.getByRole('status', { name: 'Situação de S01' })).toContainText('Pesos do fechamento: M 1,0 · R 1,2 · A 2,5')
  await expect(sec.getByRole('button', { name: 'Reabrir' })).toBeVisible()
  await sec.getByRole('button', { name: 'Editar pesos' }).click()
  const dialog = page.getByRole('dialog', { name: 'Editar pesos' })
  await dialog.getByLabel('Comparecimento esperado').fill('1,5')
  await expect(dialog.getByRole('alert')).toContainText('entre 0 e 1')
  await expect(dialog.getByRole('button', { name: 'Salvar pesos' })).toBeDisabled()
})

test('competicao: a past open week warns and the LO can close it after confirming', async ({ page }) => {
  await page.goto('/componentes')
  const sec = page.getByRole('region', { name: 'Competição', exact: true })
  await expect(sec.getByRole('status', { name: 'Situação de S02' })).toContainText('o resultado muda até o LO fechar')
  const dialog = page.getByRole('dialog', { name: 'Fechar S02?' })
  await expect(async () => {
    await sec.getByRole('button', { name: 'Fechar semana' }).click()
    await expect(dialog).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15000 })
  await expect(dialog).toContainText('fica fora de agendadas e realizadas para sempre')
  await dialog.getByRole('button', { name: 'Fechar semana' }).click()
  await expect(dialog).toHaveCount(0)
})

test('testes A/B: variants side by side, leader, small sample, form keeps one variant per hunter', async ({ page }) => {
  await page.goto('/componentes')
  const sec = page.getByRole('region', { name: 'Testes A/B', exact: true })
  const b = sec.getByRole('group', { name: 'Variante B' }).first()
  await expect(b).toContainText('à frente na resposta')
  await expect(b).toContainText('17,3%')
  await expect(sec.getByText(/^Amostra pequena: 7 ATs no total/)).toBeVisible()
  await expect(sec.getByRole('textbox', { name: 'Conclusão' }).nth(1)).toHaveValue('B venceu na taxa de resposta.')
  const dialog = page.getByRole('dialog', { name: 'Criar teste A/B' })
  await expect(async () => {
    await sec.getByRole('button', { name: 'Criar teste' }).click()
    await expect(dialog).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15000 })
  await dialog.getByLabel('Nome').fill('Assinatura curta')
  const a = dialog.getByRole('group', { name: 'Variante A' })
  const bb = dialog.getByRole('group', { name: 'Variante B' })
  await a.getByLabel('Ana Ribeiro').check()
  await bb.getByLabel('Ana Ribeiro').check()
  await expect(a.getByLabel('Ana Ribeiro')).not.toBeChecked() // one variant per hunter
  await expect(dialog.getByRole('alert')).toHaveText('Coloque ao menos um hunter em cada variante.')
  await a.getByLabel('Bruno Lima').check()
  await expect(dialog.getByRole('button', { name: 'Criar teste' })).toBeEnabled()
})
