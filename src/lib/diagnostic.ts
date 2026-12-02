export interface DiagnosticAnswer {
  readonly label: string;
  readonly next: string;
}

export type DiagnosticNode =
  | { readonly kind: 'question'; readonly text: string; readonly hint?: string; readonly answers: readonly DiagnosticAnswer[] }
  | { readonly kind: 'result'; readonly title: string; readonly text: string; readonly category: string };

export interface DiagnosticTree {
  readonly start: string;
  readonly nodes: Readonly<Record<string, DiagnosticNode>>;
}

export function getNode(tree: DiagnosticTree, id: string): DiagnosticNode {
  const node = tree.nodes[id];
  if (!node) throw new Error(`Nœud de diagnostic introuvable : ${id}`);
  return node;
}

function reachableFrom(tree: DiagnosticTree): Set<string> {
  const seen = new Set<string>();
  const queue = [tree.start];
  while (queue.length > 0) {
    const id = queue.shift() as string;
    const node = tree.nodes[id];
    if (seen.has(id) || !node) continue;
    seen.add(id);
    if (node.kind === 'question') queue.push(...node.answers.map((a) => a.next));
  }
  return seen;
}

export function validateTree(tree: DiagnosticTree, categories: readonly string[]): string[] {
  const errors: string[] = [];
  if (!tree.nodes[tree.start]) errors.push(`Nœud de départ inexistant : ${tree.start}`);

  for (const [id, node] of Object.entries(tree.nodes)) {
    if (node.kind === 'result') {
      if (!categories.includes(node.category)) errors.push(`${id} : catégorie inconnue « ${node.category} »`);
      continue;
    }
    if (node.answers.length === 0) errors.push(`${id} : question sans réponse`);
    for (const answer of node.answers) {
      if (!tree.nodes[answer.next]) errors.push(`${id} : lien vers un nœud inexistant « ${answer.next} »`);
    }
  }

  const reachable = reachableFrom(tree);
  for (const id of Object.keys(tree.nodes)) {
    if (!reachable.has(id)) errors.push(`${id} : nœud inaccessible`);
  }
  return errors;
}
