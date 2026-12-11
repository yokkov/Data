import assert from 'node:assert/strict';
import {test} from 'node:test';

import {capacite, estBloque, euros, filtrer, ilYa, lienSur, lireJournal, sources} from '../src/annonces.ts';

const brut = {
  genere_le: '2026-12-11T10:00:00Z',
  annonces: [
    {cle: 'eBay:1', source: 'eBay', marge: 50, note: 4, vu_le: '2026-12-11T09:00:00Z', alertes: ['écran à changer', 3]},
    {cle: 'Vinted:2', source: 'Vinted', marge: 140, note: 9, vu_le: '2026-12-11T09:30:00Z', alerte_envoyee: true},
    {cle: 'Vinted:3', source: 'Vinted', marge: 90, note: 6, vu_le: '2026-12-11T09:45:00Z'},
    {cle: 'eBay:4', source: 'eBay', marge: 200, note: 0, verdict: 'iCloud / Blacklist', vu_le: '2026-12-11T09:50:00Z'},
    {cle: 'sans-date', vu_le: 'pas une date'},
    'texte',
  ],
};

test('lireJournal garde les annonces valides et ignore les autres', () => {
  const journal = lireJournal(brut);

  assert.equal(journal.genereLe?.toISOString(), '2026-12-11T10:00:00.000Z');
  assert.deepEqual(journal.annonces.map(a => a.cle), ['eBay:1', 'Vinted:2', 'Vinted:3', 'eBay:4']);
  assert.deepEqual(journal.annonces[0].alertes, ['écran à changer']);
  assert.equal(journal.annonces[0].alerte_envoyee, false);
  assert.equal(journal.annonces[1].alerte_envoyee, true);
});

test('lireJournal renvoie un journal vide pour un contenu inattendu', () => {
  assert.deepEqual(lireJournal(null), {genereLe: null, annonces: []});
  assert.deepEqual(lireJournal({annonces: 'x'}).annonces, []);
});

test('filtrer applique source et note minimale, triées par note puis marge', () => {
  const {annonces} = lireJournal(brut);

  assert.deepEqual(filtrer(annonces, {source: 'toutes', noteMin: 0}).map(a => a.cle), ['Vinted:2', 'Vinted:3', 'eBay:1', 'eBay:4']);
  assert.deepEqual(filtrer(annonces, {source: 'Vinted', noteMin: 8}).map(a => a.cle), ['Vinted:2']);
  assert.deepEqual(filtrer(annonces, {source: 'eBay', noteMin: 5}), []);
});

test('estBloque reconnaît les iPhone verrouillés', () => {
  const {annonces} = lireJournal(brut);

  assert.deepEqual(annonces.filter(estBloque).map(a => a.cle), ['eBay:4']);
});

test('sources liste chaque source une fois, triée', () => {
  assert.deepEqual(sources(lireJournal(brut).annonces), ['Vinted', 'eBay']);
});

test('lienSur refuse ce qui n’est pas https', () => {
  assert.equal(lienSur('https://www.vinted.fr/items/1'), 'https://www.vinted.fr/items/1');
  assert.equal(lienSur('javascript:alert(1)'), null);
  assert.equal(lienSur('http://exemple.fr'), null);
});

test('formats : capacité, euros, temps écoulé', () => {
  const maintenant = new Date('2026-12-11T10:00:00Z');

  assert.equal(capacite(256), '256 Go');
  assert.equal(capacite(1024), '1 To');
  assert.equal(euros(1234.4).replace(/\s/g, ' '), '1 234 €');
  assert.equal(ilYa(new Date('2026-12-11T09:59:50Z'), maintenant), "à l'instant");
  assert.equal(ilYa(new Date('2026-12-11T09:48:00Z'), maintenant), 'il y a 12 min');
  assert.equal(ilYa(new Date('2026-12-11T07:00:00Z'), maintenant), 'il y a 3 h');
  assert.equal(ilYa(new Date('2026-12-09T09:00:00Z'), maintenant), 'il y a 2 j');
});
