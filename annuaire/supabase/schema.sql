-- =============================================================================
--  Annuaire professionnel — schéma Supabase / PostgreSQL
--  À exécuter tel quel dans Supabase → SQL Editor (idempotent : ré-exécutable).
--  Ensuite, exécuter seed.sql pour le jeu de données de démonstration.
-- =============================================================================

-- Extensions --------------------------------------------------------------------
-- Supabase installe les extensions dans le schéma « extensions ».
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- Normalisation pour la recherche ----------------------------------------------
-- Minuscules + suppression des accents, sans dépendre de l'extension unaccent
-- (translate est IMMUTABLE, donc utilisable dans des colonnes générées et des
-- index). Le front applique exactement la même normalisation à la saisie.
create or replace function public.normaliser_recherche(texte text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select translate(
    lower(coalesce(texte, '')),
    'àáâãäåāçćčèéêëēėęîïíīįìñńôöòóœøōõßśšûüùúūÿýžźż',
    'aaaaaaaccceeeeeeeiiiiiinnoooooooosssuuuuuyyzzz'
  );
$$;

-- Tables ----------------------------------------------------------------------
create table if not exists public.villes (
  id           bigint generated always as identity primary key,
  nom          text    not null check (char_length(nom) between 1 and 120),
  code_postal  text    not null check (code_postal ~ '^[0-9]{5}$'),
  departement  text    not null check (char_length(departement) between 1 and 120),
  population   integer not null check (population >= 50000),
  recherche    text generated always as (
                 public.normaliser_recherche(nom || ' ' || code_postal || ' ' || departement)
               ) stored,
  constraint villes_nom_cp_unique unique (nom, code_postal)
);

create table if not exists public.metiers (
  id         bigint generated always as identity primary key,
  nom        text not null check (char_length(nom) between 1 and 120),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  categorie  text not null check (char_length(categorie) between 1 and 80),
  recherche  text generated always as (
               public.normaliser_recherche(nom || ' ' || categorie)
             ) stored
);

create table if not exists public.professionnels (
  id          bigint generated always as identity primary key,
  ville_id    bigint not null references public.villes (id)  on delete restrict,
  metier_id   bigint not null references public.metiers (id) on delete restrict,
  nom         text   not null check (char_length(btrim(nom))    between 1 and 80),
  prenom      text   not null check (char_length(btrim(prenom)) between 1 and 80),
  telephone   text   not null check (telephone ~ '^\+?[0-9 .()-]{6,20}$'),
  email       text   not null check (
                char_length(email) <= 254
                and email ~* '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'
              ),
  created_at  timestamptz not null default now(),
  -- Texte dénormalisé (nom, prénom, métier, ville) maintenu par trigger :
  -- une seule colonne indexée en trigrammes → .ilike() ultra-rapide.
  recherche   text not null default ''
);

-- Index -----------------------------------------------------------------------
-- Clés étrangères + tri d'affichage.
create index if not exists professionnels_ville_idx        on public.professionnels (ville_id);
create index if not exists professionnels_metier_idx       on public.professionnels (metier_id);
create index if not exists professionnels_ville_metier_idx on public.professionnels (ville_id, metier_id, nom, prenom);
-- Anti-doublon : une adresse e-mail = une fiche.
create unique index if not exists professionnels_email_unique on public.professionnels (lower(email));

-- Recherche floue côté serveur (ILIKE '%…%' accéléré par pg_trgm).
create index if not exists villes_recherche_trgm
  on public.villes using gin (recherche extensions.gin_trgm_ops);
create index if not exists metiers_recherche_trgm
  on public.metiers using gin (recherche extensions.gin_trgm_ops);
create index if not exists professionnels_recherche_trgm
  on public.professionnels using gin (recherche extensions.gin_trgm_ops);
create index if not exists villes_population_idx on public.villes (population desc);

-- Maintien de professionnels.recherche ------------------------------------------
create or replace function public.professionnels_maj_recherche()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nom    := btrim(new.nom);
  new.prenom := btrim(new.prenom);
  new.email  := lower(btrim(new.email));
  select public.normaliser_recherche(
           new.prenom || ' ' || new.nom || ' ' || m.nom || ' ' || v.nom || ' ' || v.code_postal
         )
    into new.recherche
    from public.metiers m, public.villes v
   where m.id = new.metier_id and v.id = new.ville_id;
  new.recherche := coalesce(new.recherche, '');
  return new;
end;
$$;

drop trigger if exists professionnels_recherche_trg on public.professionnels;
create trigger professionnels_recherche_trg
  before insert or update of nom, prenom, email, ville_id, metier_id
  on public.professionnels
  for each row execute function public.professionnels_maj_recherche();

-- Si une ville ou un métier est renommé, on recalcule les fiches concernées.
create or replace function public.rafraichir_recherche_professionnels()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'villes' then
    update public.professionnels set nom = nom where ville_id = new.id;
  else
    update public.professionnels set nom = nom where metier_id = new.id;
  end if;
  return null;
end;
$$;

drop trigger if exists villes_rafraichir_trg on public.villes;
create trigger villes_rafraichir_trg
  after update of nom, code_postal on public.villes
  for each row execute function public.rafraichir_recherche_professionnels();

drop trigger if exists metiers_rafraichir_trg on public.metiers;
create trigger metiers_rafraichir_trg
  after update of nom on public.metiers
  for each row execute function public.rafraichir_recherche_professionnels();

-- Vues de lecture (compteurs) --------------------------------------------------
-- security_invoker = on : les vues respectent les politiques RLS des tables.
create or replace view public.v_villes
with (security_invoker = on) as
select v.id, v.nom, v.code_postal, v.departement, v.population, v.recherche,
       coalesce(c.nb, 0)::int as nb_professionnels
  from public.villes v
  left join (
    select ville_id, count(*) as nb from public.professionnels group by ville_id
  ) c on c.ville_id = v.id;

create or replace view public.v_metiers_ville
with (security_invoker = on) as
select p.ville_id, m.id, m.nom, m.slug, m.categorie,
       count(*)::int as nb_professionnels
  from public.professionnels p
  join public.metiers m on m.id = p.metier_id
 group by p.ville_id, m.id, m.nom, m.slug, m.categorie;

create or replace view public.v_professionnels
with (security_invoker = on) as
select p.id, p.nom, p.prenom, p.telephone, p.email, p.created_at, p.recherche,
       p.ville_id,  v.nom  as ville_nom, v.code_postal,
       p.metier_id, m.nom  as metier_nom, m.slug as metier_slug, m.categorie
  from public.professionnels p
  join public.villes  v on v.id = p.ville_id
  join public.metiers m on m.id = p.metier_id;

-- Row Level Security ----------------------------------------------------------
alter table public.villes         enable row level security;
alter table public.metiers        enable row level security;
alter table public.professionnels enable row level security;

-- Lecture publique (clé anon) sur les trois tables.
drop policy if exists "villes_lecture_publique" on public.villes;
create policy "villes_lecture_publique" on public.villes
  for select to anon, authenticated using (true);

drop policy if exists "metiers_lecture_publique" on public.metiers;
create policy "metiers_lecture_publique" on public.metiers
  for select to anon, authenticated using (true);

drop policy if exists "professionnels_lecture_publique" on public.professionnels;
create policy "professionnels_lecture_publique" on public.professionnels
  for select to anon, authenticated using (true);

-- Écriture -----------------------------------------------------------------------
-- ⚠️ MODE DÉMO : n'importe quel visiteur (clé anon) peut AJOUTER une fiche.
-- Les contraintes CHECK ci-dessus valident le format ; rien n'est modifiable
-- ni supprimable depuis le navigateur (aucune politique UPDATE / DELETE).
--
-- EN PRODUCTION, remplacez cette politique par la version authentifiée :
--   drop policy "professionnels_insertion_demo" on public.professionnels;
--   create policy "professionnels_insertion_authentifiee" on public.professionnels
--     for insert to authenticated with check (true);
-- (et ajoutez une colonne owner uuid default auth.uid() + des politiques
--  UPDATE / DELETE « using (owner = auth.uid()) » si chacun gère sa fiche).
drop policy if exists "professionnels_insertion_demo" on public.professionnels;
create policy "professionnels_insertion_demo" on public.professionnels
  for insert to anon, authenticated with check (true);

-- Villes et métiers restent en lecture seule côté client (gérés via le
-- dashboard Supabase ou la clé service_role, qui contourne RLS).

-- Droits (Supabase les accorde déjà par défaut ; explicites pour la lisibilité).
grant usage on schema public to anon, authenticated;
grant select on public.villes, public.metiers, public.professionnels to anon, authenticated;
grant select on public.v_villes, public.v_metiers_ville, public.v_professionnels to anon, authenticated;
grant insert (ville_id, metier_id, nom, prenom, telephone, email)
  on public.professionnels to anon, authenticated;
