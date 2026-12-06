import { test, expect } from '@playwright/test'

// Gallery-based (CI can't log in) + the real redirects.

for (const path of ['/hunters', '/competicao']) {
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
  await table.getByRole('button', { name: /Ana Ribeiro/ }).click()
  const drawer = page.getByRole('dialog', { name: 'Ana Ribeiro' })
  await expect(drawer.getByRole('img', { name: 'ATs por semana: S01 2, S02 3, S03 4, S04 3, S05 2' })).toBeVisible()
  await expect(drawer.getByText('14 ATs no ciclo · 3 nesta semana.')).toBeVisible()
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
  // latest week first; switch to S01
  await expect(sec.getByRole('table', { name: 'Ranking de S02' })).toBeVisible()
  await sec.getByRole('combobox', { name: 'Semana' }).selectOption({ label: 'S01 · 07/12 a 13/12 · Ana Ribeiro' })
  const s1 = sec.getByRole('table', { name: 'Ranking de S01' })
  await expect(s1.getByRole('row').nth(1)).toContainText('16,1')
  await sec.getByRole('button', { name: 'Editar pesos' }).click()
  const dialog = page.getByRole('dialog', { name: 'Editar pesos' })
  await dialog.getByLabel('Comparecimento esperado').fill('1,5')
  await expect(dialog.getByRole('alert')).toContainText('entre 0 e 1')
  await expect(dialog.getByRole('button', { name: 'Salvar pesos' })).toBeDisabled()
})
