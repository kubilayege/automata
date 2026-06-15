"use client";

import { NODE_TYPES, type NodeType } from "@/lib/types";
import { cn } from "@/lib/utils";

type NodePaletteProps = {
  onAddNode: (type: NodeType) => void;
};

export function NodePalette({ onAddNode }: NodePaletteProps) {
  return (
    <div className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3">
      <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
        Elements
      </h3>
      <p className="mb-3 px-1 text-[11px] leading-relaxed text-zinc-600">
        Drag onto canvas or click to add
      </p>
      {NODE_TYPES.map((node) => (
        <button
          key={node.type}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData("application/automata-node", node.type);
            e.dataTransfer.effectAllowed = "move";
          }}
          onClick={() => onAddNode(node.type)}
          className={cn(
            "flex items-start gap-3 rounded-lg px-3 py-3 text-left",
            "cursor-grab active:cursor-grabbing",
            "border border-transparent hover:border-zinc-700/60 hover:bg-zinc-800/60",
            "transition-colors duration-150",
          )}
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold"
            style={{ backgroundColor: `${node.color}22`, color: node.color }}
          >
            {node.icon}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-zinc-200">{node.label}</div>
            <div className="mt-0.5 text-[11px] leading-snug text-zinc-500">
              {node.description}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
