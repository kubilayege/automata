"use client";

import type { DiagramEdge, DiagramNode, GateType } from "@/lib/types";
import { DEFAULT_RESOURCES, GATE_TYPES } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Trash2 } from "lucide-react";

type PropertiesPanelProps = {
  selectedNode: DiagramNode | null;
  selectedEdge: DiagramEdge | null;
  selectedEdgeSource?: DiagramNode | null;
  poolLabels?: Record<string, string>;
  onUpdateNode: (id: string, updates: Partial<DiagramNode>) => void;
  onUpdateEdge: (id: string, updates: Partial<DiagramEdge>) => void;
  onDeleteNode: (id: string) => void;
  onDeleteEdge: (id: string) => void;
};

export function PropertiesPanel({
  selectedNode,
  selectedEdge,
  selectedEdgeSource,
  poolLabels,
  onUpdateNode,
  onUpdateEdge,
  onDeleteNode,
  onDeleteEdge,
}: PropertiesPanelProps) {
  if (!selectedNode && !selectedEdge) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center">
        <div className="text-4xl mb-3 opacity-30">◎</div>
        <p className="text-sm text-zinc-500">
          Select a node or connection to edit its properties
        </p>
      </div>
    );
  }

  if (selectedEdge) {
    const gateType = selectedEdgeSource?.type === "gate"
      ? (selectedEdgeSource.gateType ?? "probability")
      : null;

    return (
      <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">
            {gateType ? "Gate Connection" : "Connection"}
          </h3>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDeleteEdge(selectedEdge.id)}
            className="text-red-400 hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>

        {gateType === "probability" && (
          <div className="space-y-3">
            <div>
              <Label>Chance Weight</Label>
              <Input
                type="number"
                min={0}
                step={1}
                value={selectedEdge.probability ?? ""}
                placeholder="equal share"
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    probability: e.target.value
                      ? parseFloat(e.target.value)
                      : undefined,
                    label: e.target.value ? `${e.target.value}` : undefined,
                  })
                }
              />
              <p className="mt-1 text-[11px] leading-snug text-zinc-500">
                Relative weight across all outgoing connections. Higher means
                more likely.
              </p>
            </div>
          </div>
        )}

        {gateType === "deterministic" && (
          <div className="space-y-3">
            <div>
              <Label>Percentage</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={selectedEdge.probability ?? ""}
                  placeholder="equal share"
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, {
                      probability: e.target.value
                        ? parseFloat(e.target.value)
                        : undefined,
                      label: e.target.value ? `${e.target.value}%` : undefined,
                    })
                  }
                />
                <span className="text-sm text-zinc-500">%</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-zinc-500">
                Fixed share of every incoming batch routed down this connection.
              </p>
            </div>
          </div>
        )}

        {gateType === "condition" && (
          <div className="space-y-3">
            <div>
              <Label>Condition</Label>
              <Input
                value={selectedEdge.condition ?? ""}
                placeholder="e.g. [Treasury] > 10"
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    condition: e.target.value || undefined,
                    label: e.target.value || undefined,
                  })
                }
              />
              <p className="mt-1 text-[11px] leading-snug text-zinc-500">
                Resources flow through the first matching connection. Empty
                means always true.
              </p>
              {poolLabels && Object.keys(poolLabels).length > 0 && (
                <div className="mt-2 rounded-md bg-zinc-800/60 p-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                    Available references
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {Object.values(poolLabels).map((label) => (
                      <code
                        key={label}
                        className="rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-amber-300"
                      >
                        [{label}]
                      </code>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[10px] leading-snug text-zinc-600">
                    Operators: {">"} {"<"} {">="} {"<="} == != {"&&"} {"||"} + -
                    * /
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {!gateType && (
          <div className="space-y-3">
            <div>
              <Label>Flow Rate</Label>
              <Input
                type="number"
                min={0}
                step={0.1}
                value={selectedEdge.flowRate}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    flowRate: parseFloat(e.target.value) || 0,
                    label: `${e.target.value}/s`,
                  })
                }
              />
            </div>
            <div>
              <Label>Label</Label>
              <Input
                value={selectedEdge.label ?? ""}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, { label: e.target.value })
                }
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!selectedNode) return null;

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white capitalize">
          {selectedNode.type}
        </h3>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onDeleteNode(selectedNode.id)}
          className="text-red-400 hover:text-red-300"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-3">
        <div>
          <Label>Label</Label>
          <Input
            value={selectedNode.label}
            onChange={(e) =>
              onUpdateNode(selectedNode.id, { label: e.target.value })
            }
          />
        </div>

        <div>
          <Label>Resource Type</Label>
          <Select
            value={selectedNode.resourceType}
            onChange={(e) =>
              onUpdateNode(selectedNode.id, { resourceType: e.target.value })
            }
          >
            {DEFAULT_RESOURCES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <Label>Activation Mode</Label>
          <Select
            value={selectedNode.activationMode}
            onChange={(e) =>
              onUpdateNode(selectedNode.id, {
                activationMode: e.target.value as DiagramNode["activationMode"],
              })
            }
          >
            <option value="automatic">Automatic</option>
            <option value="passive">Passive</option>
            <option value="interactive">Interactive</option>
            <option value="once">Once</option>
          </Select>
        </div>

        {selectedNode.type === "gate" && (
          <div>
            <Label>Gate Logic</Label>
            <Select
              value={selectedNode.gateType ?? "probability"}
              onChange={(e) =>
                onUpdateNode(selectedNode.id, {
                  gateType: e.target.value as GateType,
                })
              }
            >
              {GATE_TYPES.map((g) => (
                <option key={g.type} value={g.type}>
                  {g.label}
                </option>
              ))}
            </Select>
            <p className="mt-1 text-[11px] leading-snug text-zinc-500">
              {GATE_TYPES.find(
                (g) => g.type === (selectedNode.gateType ?? "probability"),
              )?.description}
            </p>
          </div>
        )}

        {(selectedNode.type === "pool" || selectedNode.type === "trader") && (
          <>
            <div>
              <Label>Initial Value</Label>
              <Input
                type="number"
                min={0}
                value={selectedNode.initialValue ?? 0}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, {
                    initialValue: parseFloat(e.target.value) || 0,
                  })
                }
              />
            </div>
            {selectedNode.type === "pool" && (
              <div>
                <Label>Capacity</Label>
                <Input
                  type="number"
                  min={0}
                  value={selectedNode.capacity ?? ""}
                  placeholder="Unlimited"
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      capacity: e.target.value
                        ? parseFloat(e.target.value)
                        : undefined,
                    })
                  }
                />
              </div>
            )}
          </>
        )}

        {selectedNode.type === "converter" && (
          <>
            <div>
              <Label>Output Resource</Label>
              <Select
                value={selectedNode.outputResourceType ?? selectedNode.resourceType}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, {
                    outputResourceType: e.target.value,
                  })
                }
              >
                {DEFAULT_RESOURCES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Conversion Ratio</Label>
              <Input
                type="number"
                min={0}
                step={0.1}
                value={selectedNode.conversionRatio ?? 1}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, {
                    conversionRatio: parseFloat(e.target.value) || 1,
                  })
                }
              />
            </div>
          </>
        )}

        {selectedNode.type === "trader" && (
          <div>
            <Label>Trade Rate</Label>
            <Input
              type="number"
              min={0}
              step={0.1}
              value={selectedNode.tradeRate ?? 1}
              onChange={(e) =>
                onUpdateNode(selectedNode.id, {
                  tradeRate: parseFloat(e.target.value) || 1,
                })
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
