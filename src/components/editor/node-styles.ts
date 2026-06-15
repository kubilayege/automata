import type { NodeType } from "@/lib/types";
import { NODE_TYPES } from "@/lib/types";

export function getNodeMeta(type: NodeType) {
  return NODE_TYPES.find((n) => n.type === type)!;
}

export const nodeStyles: Record<
  NodeType,
  { bg: string; border: string; text: string }
> = {
  source: {
    bg: "bg-emerald-950/80",
    border: "border-emerald-500",
    text: "text-emerald-400",
  },
  pool: {
    bg: "bg-blue-950/80",
    border: "border-blue-500",
    text: "text-blue-400",
  },
  drain: {
    bg: "bg-red-950/80",
    border: "border-red-500",
    text: "text-red-400",
  },
  converter: {
    bg: "bg-purple-950/80",
    border: "border-purple-500",
    text: "text-purple-400",
  },
  gate: {
    bg: "bg-amber-950/80",
    border: "border-amber-500",
    text: "text-amber-400",
  },
  trader: {
    bg: "bg-cyan-950/80",
    border: "border-cyan-500",
    text: "text-cyan-400",
  },
};
