import type {
  ActivationMode,
  Diagram,
  DiagramEdge,
  DiagramNode,
  GateType,
  NodeType,
} from "./types";

/**
 * Share-via-code: serialize an entire diagram into a compact, URL-safe string
 * that can be pasted anywhere or carried in a URL hash. No server, no account —
 * the code *is* the document.
 *
 * Format: "A1" + base64url(JSON(compact)).
 *
 * The compact form remaps node ids to array indices (so edges reference small
 * integers instead of long timestamp ids) and drops default values. This keeps
 * a typical 6-node diagram well under ~400 characters.
 */

const VERSION = 1;
const PREFIX = "A1";

const NODE_TYPE_TO_CODE: Record<NodeType, string> = {
  source: "s",
  pool: "p",
  drain: "d",
  converter: "c",
  gate: "g",
  trader: "t",
};
const CODE_TO_NODE_TYPE: Record<string, NodeType> = Object.fromEntries(
  Object.entries(NODE_TYPE_TO_CODE).map(([k, v]) => [v, k as NodeType]),
) as Record<string, NodeType>;

const ACTIVATION_TO_CODE: Record<ActivationMode, string> = {
  automatic: "a",
  passive: "p",
  interactive: "i",
  once: "o",
};
const CODE_TO_ACTIVATION: Record<string, ActivationMode> = Object.fromEntries(
  Object.entries(ACTIVATION_TO_CODE).map(([k, v]) => [v, k as ActivationMode]),
) as Record<string, ActivationMode>;

const GATE_TO_CODE: Record<GateType, string> = {
  deterministic: "d",
  probability: "p",
  condition: "c",
};
const CODE_TO_GATE: Record<string, GateType> = Object.fromEntries(
  Object.entries(GATE_TO_CODE).map(([k, v]) => [v, k as GateType]),
) as Record<string, GateType>;

type CompactNode = {
  t: string; // type code
  l: string; // label
  x: number;
  y: number;
  r?: string; // resourceType (omitted when "gold")
  a?: string; // activation code (omitted when automatic)
  iv?: number;
  c?: number;
  or?: string;
  cr?: number;
  g?: string; // gate type code
  gw?: number[];
  tr?: number;
};

type CompactEdge = {
  s: number; // source node index
  t: number; // target node index
  f: number; // flowRate
  l?: string;
  p?: number;
  c?: string;
};

type Compact = {
  v: number;
  n: CompactNode[];
  e: CompactEdge[];
};

function b64urlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(s: string): string {
  const padded = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function toCompact(diagram: Diagram): Compact {
  const indexById = new Map<string, number>();
  diagram.nodes.forEach((node, i) => indexById.set(node.id, i));

  const n: CompactNode[] = diagram.nodes.map((node) => {
    const c: CompactNode = {
      t: NODE_TYPE_TO_CODE[node.type],
      l: node.label,
      x: Math.round(node.position.x),
      y: Math.round(node.position.y),
    };
    if (node.resourceType && node.resourceType !== "gold") c.r = node.resourceType;
    if (node.activationMode && node.activationMode !== "automatic")
      c.a = ACTIVATION_TO_CODE[node.activationMode];
    if (node.initialValue != null) c.iv = node.initialValue;
    if (node.capacity != null) c.c = node.capacity;
    if (node.outputResourceType != null) c.or = node.outputResourceType;
    if (node.conversionRatio != null) c.cr = node.conversionRatio;
    if (node.gateType != null) c.g = GATE_TO_CODE[node.gateType];
    if (node.gateWeights != null) c.gw = node.gateWeights;
    if (node.tradeRate != null) c.tr = node.tradeRate;
    return c;
  });

  const e: CompactEdge[] = diagram.edges
    .filter(
      (edge) => indexById.has(edge.source) && indexById.has(edge.target),
    )
    .map((edge) => {
      const c: CompactEdge = {
        s: indexById.get(edge.source)!,
        t: indexById.get(edge.target)!,
        f: edge.flowRate,
      };
      if (edge.label != null) c.l = edge.label;
      if (edge.probability != null) c.p = edge.probability;
      if (edge.condition != null) c.c = edge.condition;
      return c;
    });

  return { v: VERSION, n, e };
}

function fromCompact(compact: Compact): Diagram {
  const nodes: DiagramNode[] = compact.n.map((c, i) => {
    const type = CODE_TO_NODE_TYPE[c.t] ?? "pool";
    const node: DiagramNode = {
      id: `n${i}`,
      type,
      label: c.l ?? "",
      position: { x: c.x ?? 0, y: c.y ?? 0 },
      resourceType: c.r ?? "gold",
      activationMode: c.a ? (CODE_TO_ACTIVATION[c.a] ?? "automatic") : "automatic",
    };
    if (c.iv != null) node.initialValue = c.iv;
    if (c.c != null) node.capacity = c.c;
    if (c.or != null) node.outputResourceType = c.or;
    if (c.cr != null) node.conversionRatio = c.cr;
    if (c.g != null) node.gateType = CODE_TO_GATE[c.g] ?? "probability";
    if (c.gw != null) node.gateWeights = c.gw;
    if (c.tr != null) node.tradeRate = c.tr;
    return node;
  });

  const edges: DiagramEdge[] = compact.e
    .filter((c) => nodes[c.s] && nodes[c.t])
    .map((c, i) => {
      const edge: DiagramEdge = {
        id: `e${i}`,
        source: nodes[c.s].id,
        target: nodes[c.t].id,
        flowRate: c.f ?? 1,
      };
      if (c.l != null) edge.label = c.l;
      if (c.p != null) edge.probability = c.p;
      if (c.c != null) edge.condition = c.c;
      return edge;
    });

  return { nodes, edges };
}

/** Encode a diagram into a shareable code string. */
export function encodeDiagram(diagram: Diagram): string {
  return PREFIX + b64urlEncode(JSON.stringify(toCompact(diagram)));
}

/**
 * Decode a shareable code (or full share URL) back into a diagram.
 * Returns null if the input is not a valid Automata code.
 */
export function decodeDiagram(input: string): Diagram | null {
  if (!input) return null;
  let code = input.trim();

  // Accept a full URL or a "#..." hash — pull the code out of it.
  const hashIndex = code.lastIndexOf("#");
  if (hashIndex >= 0) {
    const afterHash = code.slice(hashIndex + 1);
    const match = afterHash.match(/(?:^|[?&])d=([^&]+)/);
    code = match ? match[1] : afterHash;
  }

  if (!code.startsWith(PREFIX)) return null;
  const payload = code.slice(PREFIX.length);

  try {
    const json = b64urlDecode(payload);
    const compact = JSON.parse(json) as Compact;
    if (!compact || !Array.isArray(compact.n) || !Array.isArray(compact.e)) {
      return null;
    }
    return fromCompact(compact);
  } catch {
    return null;
  }
}

/** Build a full share URL whose hash carries the diagram code. */
export function buildShareUrl(diagram: Diagram, origin?: string): string {
  const base =
    origin ??
    (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/s#d=${encodeDiagram(diagram)}`;
}
