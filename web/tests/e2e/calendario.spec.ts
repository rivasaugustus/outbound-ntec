import { test, expect } from '@playwright/test'
import { SAMPLE_AVAILABILITY } from '../../src/app/(frontend)/componentes/_components/GalleryCalendario'

// B7 on the gallery (CI can't log in) + the real redirect.

test('/calendario redirects a logged-out visitor to login', async ({ page }) => {
  await page.goto('/calendario')
  await expect(page).toHaveURL(/\/login$/)
})

test('calendário: agendas, free slots, choosing slots changes the text', async ({ page }) => {
  await page.goto('/componentes')
  const sec = page.getByRole('region', { name: 'Calendário', exact: true })
  const people = sec.getByRole('list', { name: 'Agendas cruzadas' }).first()
  await expect(people.getByRole('listitem').filter({ hasText: 'Rita Gomes' })).toContainText('sem agenda (conta como ocupado)')
  await expect(people.getByRole('listitem').filter({ hasText: 'Lia Moura' })).toContainText('agenda liberada')
  const text = sec.getByRole('status').or(sec.locator('output')).first()
  await expect(text).toContainText('terça (15/12) às 14h, 15h ou 16h; quarta (16/12) às 9h ou 10h')

  const grid = sec.getByRole('table', { name: 'Horários livres' })
  const slot = grid.getByRole('button', { name: 'quarta 16/12 às 10h: livre com Caio e Lia' })
  await expect(async () => {
    await slot.click()
    await expect(slot).toHaveAttribute('aria-pressed', 'true', { timeout: 1000 })
  }).toPass({ timeout: 15000 })
  await grid.getByRole('button', { name: 'terça 15/12 às 14h: livre com Lia' }).click()
  await expect(text).toHaveText('terça (15/12) às 14h; quarta (16/12) às 10h')
  await expect(sec.getByText('2 horários escolhidos')).toBeVisible()
  await sec.getByRole('button', { name: 'Limpar escolha' }).first().click()
  await expect(text).toContainText('quinta')

  await expect(sec.getByLabel('Calendário sem agenda')).toContainText('Sua agenda do Google ainda não está liberada')
})

test('envios: [DIA_SUGERIDO] comes from the calendars (afternoons only while one is free, spread over contacts); "Sugerir outro horário" and editing still work', async ({ page }) => {
  await page.route('**/api/calendar/availability', (r) => r.fulfill({ json: SAMPLE_AVAILABILITY }))
  await page.goto('/componentes')
  const panel = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Envios de hoje', exact: true }) })
  const carla = panel.getByRole('article', { name: 'Carla Nunes' })
  // today (15/12) is left out; only afternoons (21/12 14h, 28/12 15h and 16h → 2 pairs, the leftover 16h
  // pairs with 21/12 again); the 2 contacts done today + the one before took 3, so Carla wraps to the 2nd
  await expect(async () => {
    // the queue opens on the tab with late touches (LinkedIn); Carla is in WhatsApp 1
    await panel.getByRole('tab', { name: /^WhatsApp 1/ }).click()
    await expect(carla.getByRole('button', { name: 'Copiar mensagem' })).toBeEnabled({ timeout: 2000 })
  }).toPass({ timeout: 15000 })
  await carla.getByRole('button', { name: 'Ver mensagem' }).click()
  const day = carla.getByRole('textbox', { name: 'Dia sugerido' })
  await expect(day).toHaveValue('segunda (21/12) às 14h ou segunda (28/12) às 16h')
  await carla.getByRole('button', { name: 'Sugerir outro horário' }).click()
  await expect(day).toHaveValue('segunda (21/12) às 14h ou segunda (28/12) às 15h')
  await day.fill('terça (22/12) às 15h')
  await expect(carla).toContainText('podemos conversar na terça (22/12) às 15h?')
})
