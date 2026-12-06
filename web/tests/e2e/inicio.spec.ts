import { test, expect } from '@playwright/test'

// Gallery-based (CI can't log in); the /inicio redirect is in example.spec.ts.

test('inicio hunter: team slots and my week board', async ({ page }) => {
  await page.goto('/componentes')
  const home = page.getByRole('region', { name: 'Início' })
  await expect(home.getByRole('img', { name: '9 de 12 ATs, 2 suas' })).toBeVisible()
  await expect(home.getByText('A equipe está a 3 ATs da meta, com 3 dias úteis pela frente.', { exact: false })).toBeVisible()
  const board = home.getByRole('list', { name: 'Minha semana' })
  await expect(board.getByRole('listitem', { name: 'Atrasados: 1' })).toBeVisible()
  await expect(board.getByRole('listitem', { name: 'Hoje: 2' })).toBeVisible()
  await expect(board.getByRole('listitem', { name: 'Follow-ups: 1' }).getByText('Mandar o case de logística')).toBeVisible()
})

test('inicio CN: agenda by meeting day and what needs them', async ({ page }) => {
  await page.goto('/componentes')
  const home = page.getByRole('region', { name: 'Início' })
  await expect(home.getByText('qua · hoje')).toBeVisible()
  await expect(home.getByText('era 07/12', { exact: true })).toBeVisible()
  await expect(home.getByText('Metalúrgica Tanaka: no-show em 08/12')).toBeVisible()
  await expect(home.getByText('1 AT sem card no Pipedrive')).toBeVisible()
  await expect(home.getByText('2 urgentes')).toBeVisible()
  await expect(home.getByRole('tab', { name: 'Próxima' })).toBeVisible()
})

test('inicio LO: week in numbers, team order and next week checklist', async ({ page }) => {
  await page.goto('/componentes')
  const home = page.getByRole('region', { name: 'Início' })
  await expect(home.getByRole('heading', { name: 'Semana em números' })).toBeVisible()
  await expect(home.getByRole('img', { name: /^ATs: S01 7, S02 9/ })).toBeVisible()
  await expect(home.getByRole('heading', { name: 'Preparar S06' })).toBeVisible()
  await expect(home.getByText('Falta: ATs da equipe.')).toBeVisible()
  await expect(home.getByText('Alocar 2 hunters em S06')).toBeVisible()
})

test('inicio GC: waiting for a role and not logged in yet', async ({ page }) => {
  await page.goto('/componentes')
  const home = page.getByRole('region', { name: 'Início' })
  await expect(home.getByText('1 aguardando')).toBeVisible()
  await expect(home.getByText('Rafaela Pinto')).toBeVisible()
  await expect(home.getByText('igor@polijunior.com.br · GC')).toBeVisible()
})
