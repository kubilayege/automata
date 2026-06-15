import type {
  ActivationMode,
  Diagram,
  DiagramEdge,
  DiagramNode,
  SimulationEvent,
  SimulationResult,
  SimulationStep,
} from "../types";
import { evaluateCondition } from "./condition";

type NodeState = {
  value: number;
  activated: boolean;
  onceFired: boolean;
};

type SimContext = {
  nodes: Map<string, DiagramNode>;
  edges: DiagramEdge[];
  state: Map<string, NodeState>;
  events: SimulationEvent[];
};

function initState(diagram: Diagram): Map<string, NodeState> {
  const state = new Map<string, NodeState>();
  for (const node of diagram.nodes) {
    const initial =
      node.type === "pool" || node.type === "trader"
        ? (node.initialValue ?? 0)
        : 0;
    state.set(node.id, { value: initial, activated: false, onceFired: false });
  }
  return state;
}

function getOutgoing(ctx: SimContext, nodeId: string): DiagramEdge[] {
  return ctx.edges.filter((e) => e.source === nodeId);
}

function buildConditionVars(ctx: SimContext): Record<string, number> {
  const vars: Record<string, number> = {};
  for (const [id, node] of ctx.nodes) {
    const value = ctx.state.get(id)?.value ?? 0;
    vars[id.toLowerCase()] = value;
    if (node.label) vars[node.label.trim().toLowerCase()] = value;
  }
  return vars;
}

function deliverToTarget(
  ctx: SimContext,
  edge: DiagramEdge,
  amount: number,
  resourceType: string,
) {
  const target = ctx.nodes.get(edge.target);
  if (!target || amount <= 0) return;
  if (target.type === "pool") {
    addToPool(ctx, target.id, amount, resourceType);
  } else if (target.type === "drain") {
    ctx.events.push({
      type: "drain",
      to: target.id,
      amount,
      resourceType,
    });
  } else if (target.type === "converter" || target.type === "gate") {
    processNodeInput(ctx, target, amount, resourceType);
  }
}

function getIncoming(ctx: SimContext, nodeId: string): DiagramEdge[] {
  return ctx.edges.filter((e) => e.target === nodeId);
}

function shouldActivate(mode: ActivationMode, state: NodeState): boolean {
  if (mode === "interactive") return false;
  if (mode === "once") return !state.onceFired;
  return true;
}

function addToPool(
  ctx: SimContext,
  nodeId: string,
  amount: number,
  resourceType: string,
) {
  const node = ctx.nodes.get(nodeId);
  const nodeState = ctx.state.get(nodeId);
  if (!node || !nodeState || node.type !== "pool") return;

  const capacity = node.capacity ?? Infinity;
  const space = capacity - nodeState.value;
  const transferred = Math.min(amount, Math.max(0, space));
  nodeState.value += transferred;

  if (transferred > 0) {
    ctx.events.push({
      type: "flow",
      to: nodeId,
      amount: transferred,
      resourceType,
    });
  }
}

function pullFromPool(
  ctx: SimContext,
  nodeId: string,
  amount: number,
  resourceType: string,
): number {
  const node = ctx.nodes.get(nodeId);
  const nodeState = ctx.state.get(nodeId);
  if (!node || !nodeState || node.type !== "pool") return 0;

  const pulled = Math.min(amount, nodeState.value);
  nodeState.value -= pulled;

  if (pulled > 0) {
    ctx.events.push({
      type: "flow",
      from: nodeId,
      amount: pulled,
      resourceType,
    });
  }
  return pulled;
}

function processSource(ctx: SimContext, node: DiagramNode) {
  const state = ctx.state.get(node.id)!;
  if (!shouldActivate(node.activationMode, state)) return;

  const outgoing = getOutgoing(ctx, node.id);
  for (const edge of outgoing) {
    const target = ctx.nodes.get(edge.target);
    if (!target) continue;
    const amount = edge.flowRate;

    if (target.type === "pool") {
      addToPool(ctx, target.id, amount, node.resourceType);
    } else if (target.type === "drain") {
      ctx.events.push({
        type: "source",
        from: node.id,
        to: target.id,
        amount,
        resourceType: node.resourceType,
      });
    } else if (target.type === "converter" || target.type === "gate") {
      processNodeInput(ctx, target, amount, node.resourceType);
    }
  }

  if (node.activationMode === "once") state.onceFired = true;
}

function processNodeInput(
  ctx: SimContext,
  node: DiagramNode,
  amount: number,
  resourceType: string,
) {
  if (node.type === "converter") {
    const ratio = node.conversionRatio ?? 1;
    const outputType = node.outputResourceType ?? resourceType;
    const outputAmount = amount * ratio;
    const outgoing = getOutgoing(ctx, node.id);
    for (const edge of outgoing) {
      const target = ctx.nodes.get(edge.target);
      if (!target) continue;
      const transfer = Math.min(outputAmount * edge.flowRate, outputAmount);
      if (target.type === "pool") {
        addToPool(ctx, target.id, transfer, outputType);
      }
    }
    ctx.events.push({
      type: "convert",
      from: node.id,
      amount,
      resourceType: outputType,
    });
  } else if (node.type === "gate") {
    processGateOutput(ctx, node, amount, resourceType);
  } else if (node.type === "drain") {
    ctx.events.push({
      type: "drain",
      to: node.id,
      amount,
      resourceType,
    });
  }
}

function processGateOutput(
  ctx: SimContext,
  node: DiagramNode,
  amount: number,
  resourceType: string,
) {
  const outgoing = getOutgoing(ctx, node.id);
  if (outgoing.length === 0 || amount <= 0) return;
  const gateType = node.gateType ?? "probability";

  if (gateType === "deterministic") {
    const fallback = 100 / outgoing.length;
    for (const edge of outgoing) {
      const pct = edge.probability ?? fallback;
      const portion = amount * (pct / 100);
      if (portion <= 0) continue;
      deliverToTarget(ctx, edge, portion, resourceType);
      ctx.events.push({
        type: "gate",
        from: node.id,
        to: edge.target,
        amount: portion,
        resourceType,
      });
    }
    return;
  }

  if (gateType === "condition") {
    const vars = buildConditionVars(ctx);
    for (const edge of outgoing) {
      const pass = edge.condition
        ? evaluateCondition(edge.condition, vars)
        : true;
      if (!pass) continue;
      deliverToTarget(ctx, edge, amount, resourceType);
      ctx.events.push({
        type: "gate",
        from: node.id,
        to: edge.target,
        amount,
        resourceType,
      });
      return;
    }
    return;
  }

  const weights = outgoing.map((e) =>
    Math.max(0, e.probability ?? 100 / outgoing.length),
  );
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return;

  if (Number.isInteger(amount) && amount <= 100000) {
    const routed = new Array(outgoing.length).fill(0);
    for (let unit = 0; unit < amount; unit++) {
      let roll = Math.random() * total;
      for (let i = 0; i < outgoing.length; i++) {
        roll -= weights[i];
        if (roll <= 0) {
          routed[i] += 1;
          break;
        }
      }
    }
    outgoing.forEach((edge, i) => {
      if (routed[i] <= 0) return;
      deliverToTarget(ctx, edge, routed[i], resourceType);
      ctx.events.push({
        type: "gate",
        from: node.id,
        to: edge.target,
        amount: routed[i],
        resourceType,
      });
    });
    return;
  }

  let roll = Math.random() * total;
  for (let i = 0; i < outgoing.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      deliverToTarget(ctx, outgoing[i], amount, resourceType);
      ctx.events.push({
        type: "gate",
        from: node.id,
        to: outgoing[i].target,
        amount,
        resourceType,
      });
      return;
    }
  }
}

function processPool(ctx: SimContext, node: DiagramNode) {
  const state = ctx.state.get(node.id)!;
  if (!shouldActivate(node.activationMode, state)) return;

  const outgoing = getOutgoing(ctx, node.id);
  for (const edge of outgoing) {
    const target = ctx.nodes.get(edge.target);
    if (!target) continue;
    const requested = edge.flowRate;
    const pulled = pullFromPool(ctx, node.id, requested, node.resourceType);
    if (pulled <= 0) continue;

    if (target.type === "drain") {
      ctx.events.push({
        type: "drain",
        from: node.id,
        to: target.id,
        amount: pulled,
        resourceType: node.resourceType,
      });
    } else if (target.type === "pool") {
      addToPool(ctx, target.id, pulled, node.resourceType);
    } else {
      processNodeInput(ctx, target, pulled, node.resourceType);
    }
  }
}

function processDrain(ctx: SimContext, node: DiagramNode) {
  const state = ctx.state.get(node.id)!;
  if (!shouldActivate(node.activationMode, state)) return;

  const incoming = getIncoming(ctx, node.id);
  for (const edge of incoming) {
    const source = ctx.nodes.get(edge.source);
    if (!source) continue;

    if (source.type === "pool") {
      const pulled = pullFromPool(
        ctx,
        source.id,
        edge.flowRate,
        source.resourceType,
      );
      if (pulled > 0) {
        ctx.events.push({
          type: "drain",
          from: source.id,
          to: node.id,
          amount: pulled,
          resourceType: source.resourceType,
        });
      }
    }
  }
}

function processConverter(ctx: SimContext, node: DiagramNode) {
  const state = ctx.state.get(node.id)!;
  if (!shouldActivate(node.activationMode, state)) return;

  const incoming = getIncoming(ctx, node.id);
  for (const edge of incoming) {
    const source = ctx.nodes.get(edge.source);
    if (!source || source.type !== "pool") continue;
    const pulled = pullFromPool(
      ctx,
      source.id,
      edge.flowRate,
      source.resourceType,
    );
    if (pulled > 0) {
      processNodeInput(ctx, node, pulled, source.resourceType);
    }
  }
}

function processGate(ctx: SimContext, node: DiagramNode) {
  const state = ctx.state.get(node.id)!;
  if (!shouldActivate(node.activationMode, state)) return;

  const incoming = getIncoming(ctx, node.id);
  for (const edge of incoming) {
    const source = ctx.nodes.get(edge.source);
    if (!source || source.type !== "pool") continue;
    const pulled = pullFromPool(
      ctx,
      source.id,
      edge.flowRate,
      source.resourceType,
    );
    if (pulled > 0) {
      processNodeInput(ctx, node, pulled, source.resourceType);
    }
  }
}

function processTrader(ctx: SimContext, node: DiagramNode) {
  const state = ctx.state.get(node.id)!;
  if (!shouldActivate(node.activationMode, state)) return;

  const incoming = getIncoming(ctx, node.id);
  const outgoing = getOutgoing(ctx, node.id);
  const rate = node.tradeRate ?? 1;

  for (const inEdge of incoming) {
    const source = ctx.nodes.get(inEdge.source);
    if (!source || source.type !== "pool") continue;
    const pulled = pullFromPool(
      ctx,
      source.id,
      inEdge.flowRate,
      source.resourceType,
    );
    if (pulled <= 0) continue;

    state.value += pulled;

    for (const outEdge of outgoing) {
      const target = ctx.nodes.get(outEdge.target);
      if (!target || target.type !== "pool") continue;
      const tradeAmount = Math.min(
        pulled * rate * outEdge.flowRate,
        state.value,
      );
      if (tradeAmount > 0) {
        state.value -= tradeAmount;
        addToPool(ctx, target.id, tradeAmount, target.resourceType);
        ctx.events.push({
          type: "trade",
          from: node.id,
          to: target.id,
          amount: tradeAmount,
          resourceType: target.resourceType,
        });
      }
    }
  }
}

function runStep(ctx: SimContext) {
  ctx.events = [];
  const order: DiagramNode["type"][] = [
    "source",
    "pool",
    "converter",
    "gate",
    "trader",
    "drain",
  ];

  for (const type of order) {
    for (const node of ctx.nodes.values()) {
      if (node.type !== type) continue;
      switch (type) {
        case "source":
          processSource(ctx, node);
          break;
        case "pool":
          processPool(ctx, node);
          break;
        case "drain":
          processDrain(ctx, node);
          break;
        case "converter":
          processConverter(ctx, node);
          break;
        case "gate":
          processGate(ctx, node);
          break;
        case "trader":
          processTrader(ctx, node);
          break;
      }
    }
  }
}

function collectPoolValues(ctx: SimContext): Record<string, number> {
  const values: Record<string, number> = {};
  for (const [id, node] of ctx.nodes) {
    if (node.type === "pool" || node.type === "trader") {
      values[id] = ctx.state.get(id)!.value;
    }
  }
  return values;
}

export function runSimulation(
  diagram: Diagram,
  totalSteps: number,
): SimulationResult {
  const ctx: SimContext = {
    nodes: new Map(diagram.nodes.map((n) => [n.id, n])),
    edges: diagram.edges,
    state: initState(diagram),
    events: [],
  };

  const steps: SimulationStep[] = [];

  for (let i = 0; i < totalSteps; i++) {
    runStep(ctx);
    steps.push({
      step: i + 1,
      poolValues: collectPoolValues(ctx),
      events: [...ctx.events],
    });
  }

  return {
    steps,
    finalPoolValues: collectPoolValues(ctx),
    totalSteps,
  };
}

export function createDefaultDiagram(): Diagram {
  return {
    nodes: [
      {
        id: "source-1",
        type: "source",
        label: "Gold Mine",
        position: { x: 100, y: 200 },
        resourceType: "gold",
        activationMode: "automatic",
      },
      {
        id: "pool-1",
        type: "pool",
        label: "Treasury",
        position: { x: 350, y: 200 },
        resourceType: "gold",
        activationMode: "automatic",
        initialValue: 10,
        capacity: 1000,
      },
      {
        id: "drain-1",
        type: "drain",
        label: "Shop",
        position: { x: 600, y: 200 },
        resourceType: "gold",
        activationMode: "automatic",
      },
    ],
    edges: [
      {
        id: "edge-1",
        source: "source-1",
        target: "pool-1",
        flowRate: 5,
        label: "5/s",
      },
      {
        id: "edge-2",
        source: "pool-1",
        target: "drain-1",
        flowRate: 2,
        label: "2/s",
      },
    ],
  };
}
