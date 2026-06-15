"use client";

import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from "@xyflow/react";

type FlowEdgeData = {
  flowRate: number;
  label?: string;
  probability?: number;
  condition?: string;
  sourceType?: string;
  gateType?: string;
};

function gateLabel(data: FlowEdgeData): string {
  if (data.gateType === "deterministic") {
    return data.probability != null ? `${data.probability}%` : "auto %";
  }
  if (data.gateType === "condition") {
    return data.condition && data.condition.trim() ? data.condition : "always";
  }
  return data.probability != null ? `×${data.probability}` : "equal";
}

export function FlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps) {
  const edgeData = (data ?? {}) as FlowEdgeData;
  const isGate = edgeData.sourceType === "gate";
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const stroke = selected ? "#818cf8" : isGate ? "#f59e0b" : "#52525b";
  const label = isGate ? gateLabel(edgeData) : (edgeData.label ?? edgeData.flowRate);

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke,
          strokeWidth: selected ? 2.5 : 1.5,
          strokeDasharray: isGate ? "6 3" : undefined,
        }}
        markerEnd="url(#arrow)"
      />
      <EdgeLabelRenderer>
        <div
          className={
            isGate
              ? "pointer-events-all absolute max-w-[160px] truncate rounded-md border border-amber-500/50 bg-amber-950/80 px-2 py-0.5 text-[10px] font-mono text-amber-200"
              : "pointer-events-all absolute rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[10px] font-mono text-zinc-300"
          }
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
          }}
        >
          {label}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

export const economyEdgeTypes = {
  flow: FlowEdge,
};
