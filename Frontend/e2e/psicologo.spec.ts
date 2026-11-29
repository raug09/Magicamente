import { expect, test, type Page } from '@playwright/test';

// Datos que siembra Backend/scripts/e2e-seed.ts.
const PSYCHOLOGIST_EMAIL = 'psicologo.e2e@example.com';
const PENDING_EMAIL = 'psicologo.pendiente.e2e@example.com';
const PASSWORD = 'secreto123';

const login = async (page: Page, email: string) => {
  await page.goto('/entrar');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Contraseña').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
};

test('psicólogo aprobado: entra a su agenda, publica, mueve y borra horarios', async ({ page }) => {
  await login(page, PSYCHOLOGIST_EMAIL);
  await expect(page).toHaveURL(/\/agenda$/);
  await expect(page.getByRole('heading', { name: 'Mi agenda' })).toBeVisible();
  await expect(page.getByText('Tu cuenta aún no está aprobada')).toHaveCount(0);

  // Publica las 08:30 del 4 de febrero de 2030 durante 2 semanas (4 y 11 de febrero).
  await page.getByLabel('Día').fill('2030-02-04');
  await page.getByLabel('Hora').fill('08:30');
  await page.getByLabel('Repetir').fill('2');
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(page.getByText('Se crearon 2 horarios')).toBeVisible();
  await expect(page.getByText('Lunes, 4 de febrero · 08:30')).toBeVisible();
  await expect(page.getByText('Lunes, 11 de febrero · 08:30')).toBeVisible();

  // Mover la del 11 de febrero a las 09:45.
  const second = page.locator('.mantine-Card-root', { hasText: 'Lunes, 11 de febrero · 08:30' });
  await second.getByRole('button', { name: 'Mover' }).click();
  await page.getByLabel('Nueva hora').fill('09:45');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Horario movido')).toBeVisible();
  await expect(page.getByText('Lunes, 11 de febrero · 09:45')).toBeVisible();

  // Borrarla (pide confirmación).
  const moved = page.locator('.mantine-Card-root', { hasText: 'Lunes, 11 de febrero · 09:45' });
  await moved.getByRole('button', { name: 'Borrar' }).click();
  await moved.getByRole('button', { name: 'Confirmar borrado' }).click();
  await expect(page.getByText('Horario borrado')).toBeVisible();
  await expect(page.getByText('Lunes, 11 de febrero · 09:45')).toHaveCount(0);

  // Publicar otra vez el mismo horario existente responde con el error del servidor.
  await page.getByLabel('Día').fill('2030-02-04');
  await page.getByLabel('Hora').fill('08:30');
  await page.getByLabel('Repetir').fill('1');
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(page.getByText('No se pudo completar')).toBeVisible();
});

test('psicólogo pendiente: la agenda lo avisa y no deja publicar', async ({ page }) => {
  await login(page, PENDING_EMAIL);
  await expect(page).toHaveURL(/\/agenda$/);
  await expect(page.getByText('Tu cuenta aún no está aprobada')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publicar', exact: true })).toBeDisabled();

  await page.getByRole('link', { name: 'Perfil', exact: true }).click();
  await expect(page.getByText('Pendiente de revisión')).toBeVisible();
});

test('perfil del psicólogo: guarda la presentación y la formación', async ({ page }) => {
  await login(page, PSYCHOLOGIST_EMAIL);
  await expect(page).toHaveURL(/\/agenda$/);
  await page.getByRole('link', { name: 'Perfil', exact: true }).click();
  await expect(page.getByText('Aprobada')).toBeVisible();

  const description = `Acompaño procesos de ansiedad. (${Date.now()})`;
  await page.getByLabel('Presentación').fill(description);
  // El campo de etiquetas tiene un input oculto con la misma etiqueta: se busca por su texto de ayuda.
  const studies = page.getByPlaceholder('Añade un título y pulsa Enter');
  await studies.fill('Terapia de pareja');
  await studies.press('Enter');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Perfil guardado')).toBeVisible();

  // Tras recargar, los datos vienen del servidor.
  await page.reload();
  await expect(page.getByLabel('Presentación')).toHaveValue(description);
  await expect(page.getByText('Terapia de pareja')).toBeVisible();
});

test('mis citas del psicólogo carga su lista', async ({ page }) => {
  await login(page, PSYCHOLOGIST_EMAIL);
  await expect(page).toHaveURL(/\/agenda$/);
  await page.getByRole('link', { name: 'Citas', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mis citas' })).toBeVisible();
});
