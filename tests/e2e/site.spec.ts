import { expect, test } from '@playwright/test';

const TUTORIAL = '/tutoriels/universel/nettoyer-port-charge/';

test.describe('pages clés', () => {
  for (const path of ['/', '/tutoriels/', TUTORIAL, '/diagnostic/', '/outils/', '/securite/', '/marques/apple/', '/appareils/iphone-13/', '/pannes/batterie/']) {
    test(`${path} s'affiche sans erreur ni défilement horizontal`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      expect(errors).toEqual([]);
    });
  }

  test('renvoie la page 404 pour une URL inconnue', async ({ page }) => {
    const response = await page.goto('/nexiste-pas/');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Cette pièce est introuvable' })).toBeVisible();
  });
});

test('la recherche trouve un tutoriel et y mène', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'iPhone 13 batterie' }).click();
  const dialog = page.getByRole('dialog', { name: 'Recherche' });
  await expect(dialog).toBeVisible();
  await page.getByLabel('Rechercher un tutoriel').fill('batterie iphone');
  const result = dialog.getByRole('link', { name: /Remplacer la batterie/ }).first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(/\/tutoriels\/iphone-13\/batterie\/$/);
});

test('la progression est sauvegardée après rechargement', async ({ page }) => {
  await page.goto(TUTORIAL);
  const toggle = page.getByRole('button', { name: "Marquer l'étape 1 comme terminée" });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-progress-percent]')).toHaveText('20 %');
  await page.reload();
  await expect(page.getByRole('button', { name: "Marquer l'étape 1 comme terminée" })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-progress-count]')).toHaveText('1/5');
});

test('le mode atelier navigue étape par étape et valide les étapes', async ({ page }) => {
  await page.goto(TUTORIAL);
  await page.locator('header').getByRole('button', { name: 'Mode atelier' }).click();
  const stage = page.getByRole('dialog', { name: 'Mode atelier' });
  await expect(stage).toBeVisible();
  await expect(stage.locator('[data-stage-counter]')).toHaveText('Étape 1 / 5');
  await stage.getByRole('button', { name: 'Marquer comme faite' }).click();
  await expect(stage.locator('[data-stage-counter]')).toHaveText('Étape 2 / 5');
  await stage.getByRole('button', { name: 'Étape précédente' }).click();
  await expect(stage.locator('[data-stage-done]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(stage).toBeHidden();
  await expect(page.locator('[data-progress-percent]')).toHaveText('20 %');
});

test('le tutoriel terminé affiche le message de félicitations', async ({ page }) => {
  await page.goto(TUTORIAL);
  for (let n = 1; n <= 5; n++) await page.getByRole('button', { name: `Marquer l'étape ${n} comme terminée` }).click();
  await expect(page.getByRole('heading', { name: 'Réparation terminée !' })).toBeVisible();
  await page.getByRole('button', { name: 'Réinit.' }).click();
  await expect(page.getByRole('heading', { name: 'Réparation terminée !' })).toBeHidden();
});

test('les filtres limitent les résultats et se reflètent dans l’URL', async ({ page }) => {
  await page.goto('/tutoriels/');
  const cards = page.locator('[data-results] [data-tutorial]');
  const total = await cards.count();
  await page.getByRole('button', { name: 'Samsung' }).click();
  await expect(page).toHaveURL(/marque=samsung/);
  await expect(cards).toHaveCount(2);
  await page.getByRole('group', { name: 'Panne' }).getByRole('button', { name: 'Batterie' }).click();
  await expect(cards).toHaveCount(1);
  await page.getByRole('group', { name: 'Marque' }).getByRole('button', { name: 'Toutes' }).click();
  await page.getByRole('group', { name: 'Panne' }).getByRole('button', { name: 'Toutes' }).click();
  await expect(cards).toHaveCount(total);
  await page.getByLabel('Filtrer les tutoriels').fill('licorne');
  await expect(page.getByText('Aucun tutoriel ne correspond.')).toBeVisible();
});

test('le diagnostic mène au bon tutoriel', async ({ page }) => {
  await page.goto('/diagnostic/');
  await page.getByRole('button', { name: 'Non, rien du tout' }).click();
  await page.getByRole('button', { name: 'Aucune réaction' }).click();
  await page.getByRole('button', { name: 'Non, il bouge ou ressort' }).click();
  await expect(page.getByRole('heading', { name: 'Port de charge encrassé ou usé' })).toBeVisible();
  await page.getByRole('link', { name: /Nettoyer un port de charge encrassé/ }).click();
  await expect(page).toHaveURL(new RegExp(TUTORIAL));
});

test('le choix de thème est mémorisé', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Basculer le thème clair / sombre' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
