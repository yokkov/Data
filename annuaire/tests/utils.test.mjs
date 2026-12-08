import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bornesPage, celluleCsv, debounce, initiales, lienTelephone, messageErreur, nombrePages,
  normaliser, pagesVisibles, pluriel, slugifier, termesRecherche, validerProfessionnel, versCsv,
} from '../js/utils.js';

test('normaliser retire accents et majuscules comme la fonction SQL', () => {
  assert.equal(normaliser('Saint-Étienne Œuvre ÇA'), 'saint-etienne ouvre ca');
  assert.equal(normaliser(null), '');
});

test('termesRecherche nettoie les jokers et dédoublonne', () => {
  assert.deepEqual(termesRecherche('  Plombier   LYON plombier '), ['plombier', 'lyon']);
  assert.deepEqual(termesRecherche('100%_*dupont,(x)'), ['100', 'dupont', 'x']);
  assert.deepEqual(termesRecherche(''), []);
  assert.equal(termesRecherche('a b c d e f g h').length, 6);
});

test('bornesPage et nombrePages', () => {
  assert.deepEqual(bornesPage(1, 12), { debut: 0, fin: 11 });
  assert.deepEqual(bornesPage(3, 12), { debut: 24, fin: 35 });
  assert.deepEqual(bornesPage(0, 12), { debut: 0, fin: 11 });
  assert.equal(nombrePages(0, 12), 1);
  assert.equal(nombrePages(25, 12), 3);
});

test('pagesVisibles insère des ellipses', () => {
  assert.deepEqual(pagesVisibles(1, 3), [1, 2, 3]);
  assert.deepEqual(pagesVisibles(6, 12), [1, '…', 5, 6, 7, '…', 12]);
  assert.deepEqual(pagesVisibles(2, 12), [1, 2, 3, '…', 12]);
});

test('validerProfessionnel accepte une fiche correcte et normalise', () => {
  const { valeurs, erreurs } = validerProfessionnel({
    prenom: ' Léa ', nom: 'Martin', telephone: '+33 6 12 34 56 78', email: 'Lea.Martin@Example.com', ville_id: '3', metier_id: '1',
  });
  assert.deepEqual(erreurs, {});
  assert.equal(valeurs.prenom, 'Léa');
  assert.equal(valeurs.email, 'lea.martin@example.com');
  assert.equal(valeurs.ville_id, 3);
});

test('validerProfessionnel signale chaque champ invalide', () => {
  const { erreurs } = validerProfessionnel({ prenom: '', nom: 'x'.repeat(81), telephone: 'abc', email: 'pas-un-mail', ville_id: '', metier_id: '0' });
  assert.deepEqual(Object.keys(erreurs).sort(), ['email', 'metier_id', 'nom', 'prenom', 'telephone', 'ville_id']);
});

test('lienTelephone ne garde que chiffres et +', () => {
  assert.equal(lienTelephone('+33 (0)6 12.34-56 78'), 'tel:+330612345678');
});

test('celluleCsv échappe et neutralise les formules', () => {
  assert.equal(celluleCsv('simple'), 'simple');
  assert.equal(celluleCsv('a;b'), '"a;b"');
  assert.equal(celluleCsv('il dit "oui"'), '"il dit ""oui"""');
  assert.equal(celluleCsv('=CMD()'), "'=CMD()");
  assert.equal(celluleCsv('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(celluleCsv('+33 6 12'), '+33 6 12');
  assert.equal(celluleCsv('-x'), "'-x");
  assert.equal(celluleCsv(null), '');
});

test('versCsv produit BOM, en-tête et lignes CRLF', () => {
  const csv = versCsv([{ prenom: 'Léa', nom: 'Martin', metier_nom: 'Plombier', ville_nom: 'Lyon', code_postal: '69001', telephone: '06', email: 'a@b.fr' }]);
  assert.ok(csv.startsWith('﻿Prénom;Nom;Métier'));
  assert.ok(csv.includes('\r\nLéa;Martin;Plombier;Lyon;69001;06;a@b.fr\r\n'));
});

test('helpers de présentation', () => {
  assert.equal(slugifier('Saint-Étienne / Plombier'), 'saint-etienne-plombier');
  assert.equal(slugifier('***'), 'tous');
  assert.equal(initiales('élodie', 'dupont'), 'ÉD');
  assert.match(pluriel(2, 'ligne'), /^2 lignes$/);
  assert.equal(pluriel(1, 'ligne'), '1 ligne');
});

test('messageErreur traduit les codes Postgres', () => {
  assert.match(messageErreur({ code: '23505' }), /existe déjà/);
  assert.match(messageErreur({ code: 'PGRST205' }), /schema\.sql/);
  assert.match(messageErreur({ message: 'TypeError: Failed to fetch' }), /Connexion impossible/);
  assert.equal(messageErreur({ message: 'boom' }), 'boom');
  assert.match(messageErreur(undefined), /inattendue/);
});

test('debounce ne déclenche que le dernier appel', async () => {
  const appels = [];
  const f = debounce((x) => appels.push(x), 20);
  f(1); f(2); f(3);
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(appels, [3]);
  f(4); f.cancel();
  await new Promise((r) => setTimeout(r, 40));
  assert.deepEqual(appels, [3]);
});
