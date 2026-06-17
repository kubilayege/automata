export type NodeType =
  | "source"
  | "pool"
  | "drain"
  | "converter"
  | "gate"
  | "trader";

export type ActivationMode = "automatic" | "passive" | "interactive" | "once";

export type GateType = "deterministic" | "probability" | "condition";

export type ResourceType = string;

export type DiagramNode = {
  id: string;
  type: NodeType;
  label: string;
  position: { x: number; y: number };
  resourceType: ResourceType;
  activationMode: ActivationMode;
  initialValue?: number;
  capacity?: number;
  outputResourceType?: ResourceType;
  conversionRatio?: number;
  gateType?: GateType;
  gateWeights?: number[];
  tradeRate?: number;
};

export type DiagramEdge = {
  id: string;
  source: string;
  target: string;
  flowRate: number;
  label?: string;
  probability?: number;
  condition?: string;
};

export type Diagram = {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
};

export type SimulationStep = {
  step: number;
  poolValues: Record<string, number>;
  events: SimulationEvent[];
};

export type SimulationEvent = {
  type: "flow" | "convert" | "drain" | "source" | "gate" | "trade";
  from?: string;
  to?: string;
  amount: number;
  resourceType: ResourceType;
};

export type SimulationResult = {
  steps: SimulationStep[];
  finalPoolValues: Record<string, number>;
  totalSteps: number;
};

// The value of a single tracked node at every simulation step.
export type TrackedSeries = {
  nodeId: string;
  label: string;
  values: number[];
};

// A saved snapshot of one simulation run, for later viewing.
export type SimulationRun = {
  id: string;
  name: string;
  createdAt: number;
  totalSteps: number;
  series: TrackedSeries[];
};

// What the editor hands to a persistence layer when saving a run; the id and
// timestamp are assigned by the backend (Convex or localStorage).
export type SimulationRunInput = {
  name: string;
  totalSteps: number;
  series: TrackedSeries[];
};

export type NodeTypeMeta = {
  type: NodeType;
  label: string;
  description: string;
  color: string;
  icon: string;
};

export const NODE_TYPES: NodeTypeMeta[] = [
  {
    type: "source",
    label: "Source",
    description: "Generates resources into the economy",
    color: "#10b981",
    icon: "△",
  },
  {
    type: "pool",
    label: "Pool",
    description: "Stores and accumulates resources",
    color: "#3b82f6",
    icon: "○",
  },
  {
    type: "drain",
    label: "Drain",
    description: "Removes resources from the economy",
    color: "#ef4444",
    icon: "▽",
  },
  {
    type: "converter",
    label: "Converter",
    description: "Transforms one resource into another",
    color: "#a855f7",
    icon: "◇",
  },
  {
    type: "gate",
    label: "Gate",
    description: "Routes resources by chance, ratio, or condition",
    color: "#f59e0b",
    icon: "⬡",
  },
  {
    type: "trader",
    label: "Trader",
    description: "Exchanges resources between pools",
    color: "#06b6d4",
    icon: "⇄",
  },
];

export type GateTypeMeta = {
  type: GateType;
  label: string;
  description: string;
  symbol: string;
};

export const GATE_TYPES: GateTypeMeta[] = [
  {
    type: "probability",
    label: "Probability",
    description:
      "Each connection has a chance/weight. Resources are routed randomly.",
    symbol: "%?",
  },
  {
    type: "deterministic",
    label: "Deterministic",
    description:
      "Each connection takes a fixed percentage of the incoming flow.",
    symbol: "%",
  },
  {
    type: "condition",
    label: "Condition",
    description:
      "Each connection has an expression. Resources flow when it is true.",
    symbol: "ƒ",
  },
];

export const RESOURCE_COLORS: Record<string, string> = {
  gold: "#fbbf24",
  coins: "#f59e0b",
  health: "#ef4444",
  mana: "#3b82f6",
  energy: "#22c55e",
  wood: "#a16207",
  stone: "#6b7280",
  food: "#f97316",
};

export const DEFAULT_RESOURCES = [
  "gold",
  "coins",
  "health",
  "mana",
  "energy",
  "wood",
  "stone",
  "food",
];
