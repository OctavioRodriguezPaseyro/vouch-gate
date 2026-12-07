import type {
  Claim,
  ClaimEvidenceSource,
  ClaimSourceRelation,
} from "../schema/index.js";
import { calibrationCases } from "./calibration.js";
import { mutantDescription } from "./mutant.js";
import { normalizeClaimSources } from "./claim-sources.js";

export type ClaimGraphNodeType = "claim" | "source" | "check" | "fixture";

export interface ClaimGraphNode {
  id: string;
  type: ClaimGraphNodeType;
  label: string;
  claim_id?: string;
  kind?: string;
  path?: string;
  missing?: boolean;
}

export type ClaimGraphEdgeRelation =
  ClaimSourceRelation | "executed_by" | "calibrated_by" | "supersedes";

export interface ClaimGraphEdge {
  from: string;
  to: string;
  relation: ClaimGraphEdgeRelation;
  declared: boolean;
}

export interface ClaimGraph {
  version: 1;
  nodes: ClaimGraphNode[];
  edges: ClaimGraphEdge[];
}

function addNode(
  nodes: Map<string, ClaimGraphNode>,
  node: ClaimGraphNode,
): void {
  const existing = nodes.get(node.id);
  if (!existing) {
    nodes.set(node.id, node);
    return;
  }
  if (existing.missing && !node.missing) {
    nodes.set(node.id, node);
  }
}

function addEdge(
  edges: Map<string, ClaimGraphEdge>,
  edge: ClaimGraphEdge,
): void {
  const key = `${edge.from}\u0000${edge.to}\u0000${edge.relation}`;
  const existing = edges.get(key);
  if (!existing || (!existing.declared && edge.declared)) {
    edges.set(key, edge);
  }
}

function sourceNode(source: ClaimEvidenceSource): ClaimGraphNode {
  const suffix = source.locator ? `#${source.locator}` : "";
  return {
    id: `source:${source.kind}:${source.path}${suffix}`,
    type: "source",
    label: `${source.kind}:${source.path}${suffix}`,
    kind: source.kind,
    path: source.path,
  };
}

function fixtureNode(path: string): ClaimGraphNode {
  return {
    id: `fixture:${path}`,
    type: "fixture",
    label: path,
    path,
  };
}

export function buildClaimGraph(claims: Claim[]): ClaimGraph {
  const nodes = new Map<string, ClaimGraphNode>();
  const edges = new Map<string, ClaimGraphEdge>();

  for (const claim of claims) {
    addNode(nodes, {
      id: `claim:${claim.id}`,
      type: "claim",
      label: claim.id,
      claim_id: claim.id,
    });
  }

  for (const claim of claims) {
    const claimNode = `claim:${claim.id}`;
    const { sources } = normalizeClaimSources(claim);

    for (const source of sources) {
      const node = sourceNode(source);
      addNode(nodes, node);
      addEdge(edges, {
        from: claimNode,
        to: node.id,
        relation: source.relation,
        declared: true,
      });
    }

    const checkNode = `check:${claim.id}`;
    addNode(nodes, {
      id: checkNode,
      type: "check",
      label: claim.check,
      claim_id: claim.id,
    });
    addEdge(edges, {
      from: claimNode,
      to: checkNode,
      relation: "executed_by",
      declared: false,
    });

    if (claim.calibration) {
      if (claim.calibration.good) {
        const good = fixtureNode(claim.calibration.good);
        addNode(nodes, good);
        addEdge(edges, {
          from: claimNode,
          to: good.id,
          relation: "calibrated_by",
          declared: false,
        });
      }

      for (const item of calibrationCases(claim.calibration)) {
        if (item.path) {
          const fixture = fixtureNode(item.path);
          addNode(nodes, fixture);
          addEdge(edges, {
            from: claimNode,
            to: fixture.id,
            relation: "calibrated_by",
            declared: false,
          });
        } else if (item.mutant && "patch" in item.mutant) {
          const fixture = fixtureNode(item.mutant.patch);
          addNode(nodes, fixture);
          addEdge(edges, {
            from: claimNode,
            to: fixture.id,
            relation: "calibrated_by",
            declared: false,
          });
        } else if (item.mutant) {
          const node: ClaimGraphNode = {
            id: `fixture:mutant:${claim.id}:${item.name}`,
            type: "fixture",
            label: mutantDescription(item.mutant),
            claim_id: claim.id,
          };
          addNode(nodes, node);
          addEdge(edges, {
            from: claimNode,
            to: node.id,
            relation: "calibrated_by",
            declared: false,
          });
        }
      }
    }

    for (const target of claim.supersedes ?? []) {
      const targetNode = `claim:${target}`;
      addNode(nodes, {
        id: targetNode,
        type: "claim",
        label: target,
        claim_id: target,
        missing: !claims.some((item) => item.id === target),
      });
      addEdge(edges, {
        from: claimNode,
        to: targetNode,
        relation: "supersedes",
        declared: true,
      });
    }
  }

  const sortedNodes = [...nodes.values()].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  const sortedEdges = [...edges.values()].sort((a, b) =>
    `${a.from}\u0000${a.to}\u0000${a.relation}`.localeCompare(
      `${b.from}\u0000${b.to}\u0000${b.relation}`,
    ),
  );

  return { version: 1, nodes: sortedNodes, edges: sortedEdges };
}

export function renderClaimGraphDot(graph: ClaimGraph): string {
  const lines = ["digraph claims {", "  rankdir=LR;"];
  for (const node of graph.nodes) {
    const shape =
      node.type === "claim"
        ? "box"
        : node.type === "check"
          ? "ellipse"
          : node.type === "fixture"
            ? "note"
            : "folder";
    lines.push(
      `  "${dotEscape(node.id)}" [label="${dotEscape(node.label)}", shape=${shape}];`,
    );
  }
  for (const edge of graph.edges) {
    lines.push(
      `  "${dotEscape(edge.from)}" -> "${dotEscape(edge.to)}" [label="${edge.relation}"];`,
    );
  }
  lines.push("}");
  return `${lines.join("\n")}\n`;
}

function dotEscape(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n");
}
