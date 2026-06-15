"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { cn } from "@/lib/utils";
import type { DiagramNode } from "@/lib/types";
import { GATE_TYPES } from "@/lib/types";
import { getNodeMeta, nodeStyles } from "./node-styles";

type EconomyNodeData = DiagramNode & {
  liveValue?: number;
  isSimulating?: boolean;
};

export const EconomyNode = memo(function EconomyNode({
  data,
  selected,
  dragging,
}: NodeProps) {
  const nodeData = data as EconomyNodeData;
  const meta = getNodeMeta(nodeData.type);
  const styles = nodeStyles[nodeData.type];
  const gateMeta =
    nodeData.type === "gate"
      ? (GATE_TYPES.find((g) => g.type === (nodeData.gateType ?? "probability")) ??
        null)
      : null;
  const icon = gateMeta ? gateMeta.symbol : meta.icon;
  const subLabel = gateMeta ? `${meta.label} · ${gateMeta.label}` : meta.label;

  return (
    <div
      className={cn(
        "w-[168px] rounded-xl border-2 px-3.5 py-3 shadow-lg backdrop-blur-sm",
        "select-none cursor-grab active:cursor-grabbing",
        styles.bg,
        styles.border,
        dragging && "shadow-2xl scale-[1.02] z-10",
        selected && !dragging && "ring-2 ring-white/30 ring-offset-2 ring-offset-zinc-950",
        nodeData.isSimulating && !dragging && "ring-1 ring-white/10",
      )}
      style={{
        transition: dragging ? "none" : "box-shadow 150ms, transform 150ms",
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-zinc-600 !bg-zinc-800 !-left-1.5"
      />

      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-base font-bold",
            styles.text,
          )}
          style={{ backgroundColor: `${meta.color}18` }}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="text-sm font-semibold leading-tight text-white break-words">
            {nodeData.label}
          </div>
          <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            {subLabel}
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
        <span
          className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
          style={{
            backgroundColor: `${nodeData.resourceType === "gold" ? "#fbbf24" : "#6366f1"}22`,
            color: nodeData.resourceType === "gold" ? "#fbbf24" : "#a5b4fc",
          }}
        >
          {nodeData.resourceType}
        </span>
        {(nodeData.type === "pool" || nodeData.type === "trader") && (
          <span className="truncate font-mono text-[11px] text-zinc-300 tabular-nums">
            {nodeData.liveValue ?? nodeData.initialValue ?? 0}
            {nodeData.capacity ? ` / ${nodeData.capacity}` : ""}
          </span>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-zinc-600 !bg-zinc-800 !-right-1.5"
      />
    </div>
  );
});

export const economyNodeTypes = {
  economy: EconomyNode,
};
