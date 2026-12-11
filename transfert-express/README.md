# Transfert Express Pro — Suite Boutique

Application web de comptoir pour les **migrations de données client** (achat d'un reconditionné, reprise, changement d'écosystème) entre **Apple (iOS)**, **Samsung (One UI)** et **Xiaomi (HyperOS/MIUI)**.

React 19 + TypeScript + Tailwind CSS 4 + Lucide. Aucun backend : tout est stocké **sur l'appareil** (IndexedDB), l'app continue de fonctionner si le Wi-Fi de la boutique tombe.

## Démarrer

```bash
cd transfert-express
npm install
npm run dev        # http://localhost:5173
```

Sur l'iPad de comptoir (même réseau) : `npm run dev -- --host`, puis ouvrir l'adresse « Network » affichée.

Version de production : `npm run build` génère `dist/` (fichiers statiques, chemins relatifs) à servir avec n'importe quel serveur web (`npm run preview` pour tester).

| Commande | Rôle |
|---|---|
| `npm test` | Tests unitaires (Vitest) |
| `npm run coverage` | Tests + couverture (seuil 80 % sur `src/domain`) |
| `npm run typecheck` | Vérification TypeScript |

## Modules

1. **Moteur de routage (matrice 3×3)** : source × cible × volume × données critiques → outil optimal, câble exact ou Wi-Fi Direct 5 GHz, temps de banc estimé, alertes critiques et **checklist pré-vol bloquante** (batteries, stockage cible ≥ source + 15 % calculé automatiquement, cible réinitialisée si l'outil l'exige, VPN/4G/économiseur coupés, restrictions batterie HyperOS).
2. **Guide pas-à-pas + chronomètre de banc** : étapes cochables générées pour l'outil choisi (WhatsApp multi-OS, désactivation iMessage/FaceTime, eSIM, reconnexion bancaire/2FA avant tout effacement). Le chrono est enregistré dans le dossier et survit à un rechargement ; il affiche la rentabilité en €/h.
3. **SOS Blocage** : tiroir rose accessible partout (1 clic, `Échap` pour fermer), 5 symptômes, solutions classées de la plus rapide à la plus lourde, filtrées sur l'intervention en cours.
4. **Dossiers clients & décharge** : ticket d'intervention, contrôles post-transfert, **signature tactile**, mention légale 48 h, impression **ticket thermique 80 mm** ou **A4**, envoi du récap par **SMS / WhatsApp** ou copie, historique avec recherche, **statistiques** (temps moyen, CA, €/h, répartition par marque) et **exports JSON / CSV** (CSV « ; » + BOM pour Excel FR).

### Matrice des outils

| Source ↓ / Cible → | Apple | Samsung | Xiaomi |
|---|---|---|---|
| **Apple** | Démarrage rapide (câble > 128 Go) | Smart Switch, câble USB-C/Lightning | Assistant Google « Copier les applis et les données », câble |
| **Samsung** | Migrer vers iOS (Wi-Fi P2P) | Smart Switch (câble > 128 Go, sinon Wi-Fi Direct) | Mi Mover (Wi-Fi Direct) |
| **Xiaomi** | Migrer vers iOS (Wi-Fi P2P) | Smart Switch (câble > 128 Go, sinon Wi-Fi Direct) | Mi Mover (Wi-Fi Direct) |

Les règles métier (débits, temps fixes, seuil câble, textes des étapes et du SOS) sont dans `src/domain/` : modifiez-les là, les tests vous signaleront toute régression.

## Architecture

```
src/
  domain/      logique métier pure et testée (routage, pré-vol, guide, alertes, SOS, dossiers, stats, exports)
  storage/     repository.ts (interface + IndexedDB + repli localStorage), settings.ts
  hooks/       useTickets, useNow, useOnline
  components/  primitives UI tactiles (≥ 44 px)
  features/    routing, guide, sos, tickets, recap, stats, settings
```

### Brancher Supabase / Firebase plus tard

L'UI ne connaît que l'interface `TicketRepository` (`src/storage/repository.ts`). Pour synchroniser plusieurs postes :

1. créer une table `tickets (id text primary key, shop_id uuid, data jsonb, updated_at timestamptz)` avec RLS par boutique ;
2. écrire `SupabaseTicketRepository implements TicketRepository` (garder IndexedDB comme cache hors ligne) ;
3. le retourner dans `createTicketRepository()`.

## Limites connues

- Les données restent sur l'appareil qui les a saisies : exporter le JSON régulièrement (Réglages) tant qu'il n'y a pas de synchronisation.
- Pas de service worker : l'app doit avoir été ouverte une fois (onglet gardé ouvert) pour fonctionner pendant une coupure réseau. Les données, elles, sont toujours disponibles hors ligne.
- Les durées estimées sont des moyennes de banc ; ajustez `THROUGHPUT_GB_PER_MIN` dans `src/domain/routing.ts` avec vos propres mesures (onglet Statistiques).
