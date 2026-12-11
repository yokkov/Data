// Tableau de bord des bons plans iPhone, construit à partir du modèle Astryx
// `dashboard`. Il lit annonces.json, écrit par le bot à chaque passage.

import {useEffect, useMemo, useState} from 'react';
import {VStack, HStack, Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {Badge} from '@astryxdesign/core/Badge';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Grid} from '@astryxdesign/core/Grid';
import {Table, proportional, pixel} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {Divider} from '@astryxdesign/core/Divider';
import {Link} from '@astryxdesign/core/Link';
import {Icon} from '@astryxdesign/core/Icon';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Spinner} from '@astryxdesign/core/Spinner';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {ArrowPathIcon as RefreshIcon} from '@heroicons/react/24/outline';
import {
  type Annonce,
  type Journal,
  capacite,
  estBloque,
  euros,
  filtrer,
  ilYa,
  lienSur,
  lireJournal,
  sources,
} from '../annonces';

const URL_DONNEES = './annonces.json';
const BARRES_MAX = 12;
const MARGE_BARRE_MAX = 200;

type Etat =
  | {type: 'chargement'}
  | {type: 'erreur'; message: string}
  | {type: 'pret'; journal: Journal};

async function charger(): Promise<Journal> {
  const reponse = await fetch(URL_DONNEES, {cache: 'no-store'});
  if (reponse.status === 404) {
    return {genereLe: null, annonces: []};
  }
  if (!reponse.ok) {
    throw new Error(`HTTP ${reponse.status}`);
  }
  return lireJournal(await reponse.json());
}

// ============= ÉLÉMENTS =============

const VARIANTES: Record<string, 'success' | 'yellow' | 'orange' | 'neutral'> = {
  Excellent: 'success',
  Bon: 'yellow',
  Correct: 'orange',
};

function NoteBadge({annonce}: {annonce: Annonce}) {
  const variante = VARIANTES[annonce.verdict] ?? 'neutral';
  const label = variante === 'neutral' ? 'Bloqué' : `${annonce.note}/10`;
  return <Badge variant={variante} label={label} />;
}

function ChiffreCle({titre, valeur, detail}: {titre: string; valeur: string; detail: string}) {
  return (
    <Card>
      <VStack gap={2}>
        <Heading level={4} accessibilityLevel={3}>
          {titre}
        </Heading>
        <Heading level={2} accessibilityLevel={4}>
          {valeur}
        </Heading>
        <Text type="supporting" color="secondary">
          {detail}
        </Text>
      </VStack>
    </Card>
  );
}

function colonnes(maintenant: Date): TableColumn<Annonce>[] {
  return [
    {
      key: 'titre',
      header: 'Annonce',
      width: proportional(2, {minWidth: 220}),
      renderCell: a => {
        const lien = lienSur(a.url);
        const nom = `${a.modele} ${capacite(a.stockage)}`;
        return (
          <VStack gap={0}>
            {lien ? (
              <Link href={lien} isExternalLink>
                {nom}
              </Link>
            ) : (
              <Text type="body">{nom}</Text>
            )}
            <Text type="supporting" color="secondary">
              {a.source} · {ilYa(new Date(a.vu_le), maintenant)}
              {a.alerte_envoyee ? ' · alerte envoyée' : ''}
            </Text>
            {a.alertes.length > 0 && (
              <Text type="supporting" color="secondary">
                ⚠ {a.alertes.join(', ')}
              </Text>
            )}
          </VStack>
        );
      },
    },
    {key: 'cout', header: 'Prix + frais', width: pixel(120), renderCell: a => euros(a.cout)},
    {key: 'cote', header: 'Cote', width: pixel(100), renderCell: a => euros(a.cote)},
    {
      key: 'marge',
      header: 'Marge',
      width: proportional(1),
      renderCell: a => (
        <VStack gap={1}>
          <ProgressBar
            value={Math.min(MARGE_BARRE_MAX, Math.max(0, a.marge))}
            max={MARGE_BARRE_MAX}
            label={`Marge ${a.modele}`}
            isLabelHidden
          />
          <Text type="supporting">{euros(a.marge)}</Text>
        </VStack>
      ),
    },
    {key: 'note', header: 'Note', width: pixel(100), renderCell: a => <NoteBadge annonce={a} />},
  ];
}

function MargeParAnnonce({annonces}: {annonces: Annonce[]}) {
  const points = annonces.slice(0, BARRES_MAX).map(a => ({
    cle: a.cle,
    nom: `${a.modele.replace('iPhone ', '')} ${capacite(a.stockage)}`,
    marge: a.marge,
  }));
  return (
    <Card>
      <VStack gap={4}>
        <Heading level={4} accessibilityLevel={3}>
          Les {points.length} meilleures marges
        </Heading>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={points} margin={{top: 5, right: 10, left: 0, bottom: 5}}>
            <CartesianGrid horizontal vertical={false} stroke="var(--color-border)" />
            <XAxis
              dataKey="nom"
              tick={{fontSize: 'var(--font-size-sm)', fill: 'var(--color-text-secondary)'}}
              axisLine={false}
              tickLine={false}
              interval={0}
              angle={-20}
              textAnchor="end"
              height={60}
            />
            <YAxis
              tick={{fontSize: 'var(--font-size-sm)', fill: 'var(--color-text-secondary)'}}
              axisLine={false}
              tickLine={false}
              width={56}
              tickFormatter={(v: number) => `${v} €`}
            />
            <Tooltip formatter={v => [euros(Number(v)), 'Marge']} />
            <Bar
              dataKey="marge"
              fill="var(--color-data-categorical-blue)"
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </VStack>
    </Card>
  );
}

// ============= PAGE =============

export default function Dashboard() {
  const [etat, setEtat] = useState<Etat>({type: 'chargement'});
  const [source, setSource] = useState('toutes');
  const [noteMin, setNoteMin] = useState('0');
  const [maintenant, setMaintenant] = useState(() => new Date());

  const recharger = () => {
    setEtat({type: 'chargement'});
    charger()
      .then(journal => {
        setEtat({type: 'pret', journal});
        setMaintenant(new Date());
      })
      .catch((e: unknown) =>
        setEtat({type: 'erreur', message: e instanceof Error ? e.message : String(e)}),
      );
  };

  useEffect(recharger, []);

  const annonces = etat.type === 'pret' ? etat.journal.annonces : [];
  const visibles = useMemo(
    () => filtrer(annonces, {source, noteMin: Number(noteMin)}),
    [annonces, source, noteMin],
  );
  const listeSources = useMemo(() => sources(annonces), [annonces]);
  const cols = useMemo(() => colonnes(maintenant), [maintenant]);

  const alertes = visibles.filter(a => a.alerte_envoyee).length;
  // Les iPhone bloqués faussent les marges : hors chiffres clés et graphique.
  const debloques = useMemo(
    () => visibles.filter(a => !estBloque(a)).toSorted((a, b) => b.marge - a.marge),
    [visibles],
  );
  const meilleure = debloques[0];
  const genereLe = etat.type === 'pret' ? etat.journal.genereLe : null;
  const filtresActifs = source !== 'toutes' || noteMin !== '0';

  return (
    <Layout
      height="fill"
      content={
        <LayoutContent role="main" padding={6}>
          <VisuallyHidden as="h1">Bons plans iPhone</VisuallyHidden>
          <VStack gap={6}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={4}>
              <VStack gap={1}>
                <Heading level={3} accessibilityLevel={2}>
                  Bons plans iPhone
                </Heading>
                <Text type="supporting" color="secondary">
                  {genereLe
                    ? `Annonces des dernières 48 h · mis à jour ${ilYa(genereLe, maintenant)}`
                    : 'Annonces des dernières 48 h, mises à jour toutes les 15 min'}
                </Text>
              </VStack>
              <HStack gap={3} vAlign="center" wrap="wrap">
                <SegmentedControl label="Source" value={source} onChange={setSource}>
                  <SegmentedControlItem value="toutes" label="Toutes" />
                  {listeSources.map(s => (
                    <SegmentedControlItem key={s} value={s} label={s} />
                  ))}
                </SegmentedControl>
                <SegmentedControl label="Note minimale" value={noteMin} onChange={setNoteMin}>
                  <SegmentedControlItem value="0" label="Toutes notes" />
                  <SegmentedControlItem value="5" label="5+" />
                  <SegmentedControlItem value="8" label="8+" />
                </SegmentedControl>
                <Button
                  label="Actualiser"
                  variant="secondary"
                  size="md"
                  icon={<Icon icon={RefreshIcon} size="sm" />}
                  isDisabled={etat.type === 'chargement'}
                  onClick={recharger}
                />
              </HStack>
            </HStack>

            {etat.type === 'chargement' && <Spinner size="lg" label="Chargement des annonces…" />}

            {etat.type === 'erreur' && (
              <EmptyState
                title="Impossible de charger les annonces"
                description={`Le fichier annonces.json n'a pas pu être lu (${etat.message}).`}
                actions={<Button label="Réessayer" variant="secondary" onClick={recharger} />}
              />
            )}

            {etat.type === 'pret' && (
              <>
                <Grid columns={{minWidth: 220, max: 4, repeat: 'fit'}} gap={4}>
                  <ChiffreCle titre="Annonces" valeur={String(visibles.length)} detail="Notées par le bot en 48 h" />
                  <ChiffreCle titre="Alertes envoyées" valeur={String(alertes)} detail="Sur Telegram" />
                  <ChiffreCle
                    titre="Meilleure marge"
                    valeur={meilleure ? euros(meilleure.marge) : '—'}
                    detail={meilleure ? `${meilleure.modele} ${capacite(meilleure.stockage)}, ${meilleure.source}` : 'Aucune annonce débloquée'}
                  />
                  <ChiffreCle
                    titre="Marge moyenne"
                    valeur={debloques.length ? euros(debloques.reduce((s, a) => s + a.marge, 0) / debloques.length) : '—'}
                    detail="Hors iPhone bloqués"
                  />
                </Grid>

                {debloques.length > 0 && <MargeParAnnonce annonces={debloques} />}

                <Divider />

                <Card>
                  <HStack hAlign="between" vAlign="center" paddingBlockEnd={6}>
                    <Heading level={4} accessibilityLevel={3}>
                      Annonces, dans l'ordre des alertes du bot
                    </Heading>
                  </HStack>
                  <Table<Annonce>
                    data={visibles}
                    columns={cols}
                    idKey="cle"
                    density="compact"
                    dividers="rows"
                    hasHover
                    emptyState={
                      filtresActifs ? (
                        <EmptyState isCompact title="Aucune annonce pour ces filtres" />
                      ) : (
                        <EmptyState
                          isCompact
                          title="Pas encore d'annonce"
                          description="Le bot n'a trouvé aucun bon plan ces 48 dernières heures."
                        />
                      )
                    }
                  />
                </Card>
              </>
            )}
          </VStack>
        </LayoutContent>
      }
    />
  );
}
