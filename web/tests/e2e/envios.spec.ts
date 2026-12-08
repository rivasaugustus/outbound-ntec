import { test, expect } from '@playwright/test'

// CI can't log in with Google: /envios is checked for the redirect; the screen's components run in
// the gallery (/componentes) with sample data.

test('envios redirects a logged-out visitor to login', async ({ page }) => {
  await page.goto('/envios')
  await expect(page).toHaveURL(/\/login$/)
})

test('queue card: copy waits for [DIA_SUGERIDO]; missing data and no template are flagged', async ({ page }) => {
  await page.goto('/componentes')
  const panel = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Envios de hoje', exact: true }) })
  // only the LinkedIn track can be late (B10b)
  await expect(panel.getByRole('article', { name: 'Bruno Lopes' }).getByText('Atrasado · previsto 25/11')).toBeVisible()
  // the queue opens on the tab with late touches; WhatsApp touches are never late
  await expect(async () => {
    await panel.getByRole('tab', { name: /^WhatsApp 1/ }).click()
    await expect(panel.getByRole('article', { name: 'Carla Nunes' })).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15000 })
  const carla = panel.getByRole('article', { name: 'Carla Nunes' })
  await expect(carla.getByText(/Atrasado/)).toHaveCount(0)
  const copy = carla.getByRole('button', { name: 'Copiar mensagem' })
  await expect(copy).toBeDisabled()
  // the gallery is a big client page: on slow CI WebKit a fill before hydration is lost, so retry it
  await expect(async () => {
    await carla.getByLabel('Dia sugerido').fill('terça-feira (02/12) às 10h')
    await expect(copy).toBeEnabled({ timeout: 1000 })
  }).toPass({ timeout: 15000 })
  await expect(carla.getByRole('link', { name: 'Abrir WhatsApp' })).toHaveAttribute('href', /wa\.me\/5511987651020\?text=Bom%20dia/)
  await carla.getByRole('button', { name: 'Ver mensagem' }).click()
  await expect(carla.getByText('terça-feira (02/12) às 10h')).toBeVisible()

  await expect(panel.getByRole('article', { name: 'Davi Souza' }).getByText('A mensagem usa o cargo. Complete antes de copiar.')).toBeVisible()
  await expect(panel.getByRole('article', { name: 'Eva Lima' }).getByText(/Sem modelo de mensagem para WhatsApp 1/)).toBeVisible()
  // just marked: a disabled "Enviado" until the card leaves
  await expect(panel.getByRole('article', { name: 'Fábio Prado' }).getByRole('button', { name: 'Enviado' })).toBeDisabled()
})

test('reply dialog: positive by default, origin step preselected with the last sent', async ({ page }) => {
  await page.goto('/componentes')
  await page.getByRole('button', { name: 'Abrir “Registrar resposta”' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar resposta' })
  await expect(dialog.getByRole('radio', { name: /Positiva/ })).toBeChecked()
  await expect(dialog.getByLabel('Em qual toque veio a resposta')).toHaveValue('1')
})
