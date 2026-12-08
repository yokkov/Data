-- =============================================================================
--  Annuaire professionnel — jeu de données de démonstration
--  À exécuter APRÈS schema.sql. Ré-exécutable : les villes/métiers existants
--  sont ignorés, les fiches ne sont générées que si la table est vide.
--
--  Données fictives : les numéros utilisent les plages réservées par l'ARCEP
--  à la fiction (01 99 00 xx xx, 06 39 98 xx xx) et les e-mails les domaines
--  réservés example.com / example.org / example.net (RFC 2606).
-- =============================================================================

-- Villes de plus de 50 000 habitants (populations municipales INSEE arrondies).
insert into public.villes (nom, code_postal, departement, population) values
  ('Paris',             '75001', 'Paris',               2113705),
  ('Marseille',         '13001', 'Bouches-du-Rhône',     873076),
  ('Lyon',              '69001', 'Rhône',                522250),
  ('Toulouse',          '31000', 'Haute-Garonne',        504078),
  ('Nice',              '06000', 'Alpes-Maritimes',      348085),
  ('Nantes',            '44000', 'Loire-Atlantique',     323204),
  ('Montpellier',       '34000', 'Hérault',              302454),
  ('Strasbourg',        '67000', 'Bas-Rhin',             291313),
  ('Bordeaux',          '33000', 'Gironde',              261804),
  ('Lille',             '59000', 'Nord',                 236710),
  ('Rennes',            '35000', 'Ille-et-Vilaine',      225081),
  ('Toulon',            '83000', 'Var',                  180834),
  ('Reims',             '51100', 'Marne',                178478),
  ('Saint-Étienne',     '42000', 'Loire',                172718),
  ('Le Havre',          '76600', 'Seine-Maritime',       165830),
  ('Villeurbanne',      '69100', 'Rhône',                162780),
  ('Dijon',             '21000', 'Côte-d''Or',           159346),
  ('Angers',            '49000', 'Maine-et-Loire',       157175),
  ('Grenoble',          '38000', 'Isère',                156389),
  ('Nîmes',             '30000', 'Gard',                 148104),
  ('Clermont-Ferrand',  '63000', 'Puy-de-Dôme',          147327),
  ('Aix-en-Provence',   '13090', 'Bouches-du-Rhône',     145133),
  ('Le Mans',           '72000', 'Sarthe',               145004),
  ('Brest',             '29200', 'Finistère',            139619),
  ('Tours',             '37000', 'Indre-et-Loire',       136463),
  ('Amiens',            '80000', 'Somme',                133625),
  ('Annecy',            '74000', 'Haute-Savoie',         131272),
  ('Limoges',           '87000', 'Haute-Vienne',         129754),
  ('Metz',              '57000', 'Moselle',              120211),
  ('Perpignan',         '66000', 'Pyrénées-Orientales',  120158),
  ('Besançon',          '25000', 'Doubs',                119198),
  ('Orléans',           '45000', 'Loiret',               116344),
  ('Rouen',             '76000', 'Seine-Maritime',       114083),
  ('Caen',              '14000', 'Calvados',             108200),
  ('Mulhouse',          '68100', 'Haut-Rhin',            105735),
  ('Nancy',             '54000', 'Meurthe-et-Moselle',   104321),
  ('La Rochelle',       '17000', 'Charente-Maritime',     79961),
  ('Pau',               '64000', 'Pyrénées-Atlantiques',  76275),
  ('Bayonne',           '64100', 'Pyrénées-Atlantiques',  52099),
  ('Vannes',            '56000', 'Morbihan',              55541)
on conflict (nom, code_postal) do nothing;

insert into public.metiers (nom, slug, categorie) values
  ('Plombier',               'plombier',              'Bâtiment'),
  ('Électricien',            'electricien',           'Bâtiment'),
  ('Menuisier',              'menuisier',             'Bâtiment'),
  ('Peintre en bâtiment',    'peintre-en-batiment',   'Bâtiment'),
  ('Maçon',                  'macon',                 'Bâtiment'),
  ('Couvreur',               'couvreur',              'Bâtiment'),
  ('Chauffagiste',           'chauffagiste',          'Bâtiment'),
  ('Serrurier',              'serrurier',             'Bâtiment'),
  ('Kinésithérapeute',       'kinesitherapeute',      'Santé'),
  ('Ostéopathe',             'osteopathe',            'Santé'),
  ('Infirmier libéral',      'infirmier-liberal',     'Santé'),
  ('Psychologue',            'psychologue',           'Santé'),
  ('Avocat',                 'avocat',                'Conseil & juridique'),
  ('Expert-comptable',       'expert-comptable',      'Conseil & juridique'),
  ('Notaire',                'notaire',               'Conseil & juridique'),
  ('Coiffeur',               'coiffeur',              'Services à la personne'),
  ('Paysagiste',             'paysagiste',            'Services à la personne'),
  ('Déménageur',             'demenageur',            'Services à la personne'),
  ('Photographe',            'photographe',           'Création & numérique'),
  ('Graphiste',              'graphiste',             'Création & numérique'),
  ('Développeur web',        'developpeur-web',       'Création & numérique')
on conflict (slug) do nothing;

-- Fiches : génération déterministe (setseed), volume proportionnel à la
-- population (≈ 1 fiche / 35 000 hab., minimum 8 par ville).
select setseed(0.42);

with
prenoms as (
  select array[
    'Camille','Léa','Manon','Chloé','Inès','Sarah','Julie','Emma','Louise','Clara',
    'Lucas','Hugo','Louis','Gabriel','Arthur','Nathan','Thomas','Jules','Raphaël','Théo',
    'Nicolas','Julien','Mathilde','Pauline','Antoine','Élodie','Karim','Yasmine','Mehdi','Amina',
    'Sophie','Maxime','Céline','Romain','Aurélie','Benoît','Nadia','Olivier','Laure','Damien'
  ] as t
),
noms as (
  select array[
    'Martin','Bernard','Dubois','Thomas','Robert','Richard','Petit','Durand','Leroy','Moreau',
    'Simon','Laurent','Lefèbvre','Michel','Garcia','David','Bertrand','Roux','Vincent','Fournier',
    'Morel','Girard','André','Mercier','Dupont','Lambert','Bonnet','François','Martinez','Legrand',
    'Garnier','Faure','Rousseau','Blanc','Guérin','Muller','Henry','Roussel','Nicolas','Perrin',
    'Benali','Nguyen','Da Silva','Haddad','Lemoine','Chevalier','Fontaine','Caron','Gauthier','Barbier'
  ] as t
),
domaines as (select array['example.com','example.org','example.net'] as t),
metiers_ids as (select array_agg(id order by id) as t from public.metiers),
slots as (
  select v.id as ville_id, gs as rang
    from public.villes v
   cross join lateral generate_series(1, greatest(8, v.population / 35000)) gs
),
tirages as (
  -- random() directement dans la liste SELECT : une valeur par ligne
  -- (une sous-requête scalaire non corrélée ne serait évaluée qu'une fois).
  select s.ville_id,
         row_number() over (order by s.ville_id, s.rang)        as n,
         p.t[1 + floor(random() * array_length(p.t, 1))::int]   as prenom,
         nm.t[1 + floor(random() * array_length(nm.t, 1))::int] as nom,
         m.t[1 + floor(random() * array_length(m.t, 1))::int]   as metier_id,
         d.t[1 + floor(random() * array_length(d.t, 1))::int]   as domaine,
         random() < 0.5                                          as mobile
    from slots s
   cross join prenoms p
   cross join noms nm
   cross join metiers_ids m
   cross join domaines d
)
insert into public.professionnels (ville_id, metier_id, nom, prenom, telephone, email)
select ville_id,
       metier_id,
       nom,
       prenom,
       case when mobile
            then '06 39 98 ' || lpad(((n * 7) % 100)::text, 2, '0') || ' ' || lpad(((n * 13) % 100)::text, 2, '0')
            else '01 99 00 ' || lpad(((n * 11) % 100)::text, 2, '0') || ' ' || lpad(((n * 17) % 100)::text, 2, '0')
       end,
       public.normaliser_recherche(
         replace(replace(prenom, ' ', ''), '''', '') || '.' || replace(replace(nom, ' ', '-'), '''', '')
       ) || '.' || n || '@' || domaine
  from tirages
 where not exists (select 1 from public.professionnels);
