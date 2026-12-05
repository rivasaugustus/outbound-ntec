import { test, expect } from '@playwright/test'

// Gallery-based (CI can't log in) + the real /conversas redirect. Gallery today = 27/11/2026.

test('conversas redirects a logged-out visitor to login', async ({ page }) => {
  await page.goto('/conversas')
  await expect(page).toHaveURL(/\/login$/)
})

test('conversation cards: reply, next follow-up badge, no follow-up warning', async ({ page }) => {
  await page.goto('/componentes')
  const paula = page.getByRole('article', { name: 'Paula Andrade' }).first()
  await expect(paula.getByText('respondeu hoje (antes do primeiro toque)')).toBeVisible()
  await expect(paula.getByText('Sem próximo follow-up')).toBeVisible()
  const juliana = page.getByRole('article', { name: 'Juliana Prates' }).first()
  await expect(juliana.getByText('atrasado 2 dias')).toBeVisible()
  await expect(juliana.getByText('+2 tarefas')).toBeVisible()
  await expect(page.getByRole('article', { name: 'Caio Brandão' }).first().getByText('amanhã · 28/11')).toBeVisible()
  await expect(page.getByRole('article', { name: 'Marcos Vieira' }).first().getByText('respondeu há 2 dias no WhatsApp 1')).toBeVisible()
})

test('follow-up dialog: new task defaults to tomorrow; edit keeps the task', async ({ page }) => {
  await page.goto('/componentes')
  await page.getByRole('article', { name: 'Paula Andrade' }).first().getByRole('button', { name: 'Tarefa de follow-up' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nova tarefa de follow-up' })
  await expect(dialog.getByLabel('Data')).toHaveValue('2026-11-28')
  await dialog.getByRole('button', { name: 'Criar tarefa' }).click()
  await expect(dialog.getByText('Escreva a tarefa.')).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await page.getByRole('article', { name: 'Marcos Vieira' }).first().getByRole('button', { name: 'Editar tarefa: Ligar para alinhar a pauta' }).click()
  await expect(page.getByRole('dialog', { name: 'Editar tarefa de follow-up' }).getByLabel('Título')).toHaveValue('Ligar para alinhar a pauta')
})

test('conversas quadro: Respondeu, Follow-up and AT marcada columns', async ({ page }) => {
  await page.goto('/componentes')
  const board = page.getByRole('list', { name: 'Quadro de conversas' })
  await expect(board.getByRole('listitem', { name: 'Respondeu: 1' })).toBeVisible()
  await expect(board.getByRole('listitem', { name: 'Follow-up: 3' })).toBeVisible()
  const booked = board.getByRole('listitem', { name: 'AT marcada: 1' })
  await expect(booked.getByText('Otávio Rangel')).toBeVisible()
  await expect(booked.getByText('AT 01/12 às 10:00')).toBeVisible()
})

test('contact drawer: "Registrar resposta" offers the touches sent this round', async ({ page }) => {
  await page.goto('/componentes')
  await page.getByRole('region', { name: 'Ficha: Registrar resposta' }).getByRole('button', { name: 'Registrar resposta' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar resposta' })
  await expect(dialog.getByText('Helena Castro · Diretora de Operações')).toBeVisible()
  const step = dialog.getByLabel('Em qual toque veio a resposta')
  await expect(step).toHaveValue('2')
  await expect(step.locator('option')).toHaveText(['Antes do primeiro toque', 'LinkedIn 1', 'WhatsApp 1'])
})
