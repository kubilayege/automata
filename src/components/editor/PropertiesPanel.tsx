"use client";

import type { DiagramEdge, DiagramNode } from "@/lib/types";
import { DEFAULT_RESOURCES } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Trash2 } from "lucide-react";

type PropertiesPanelProps = {
  selectedNode: DiagramNode | null;
  selectedEdge: DiagramEdge | null;
  onUpdateNode: (id: string, updates: Partial<DiagramNode>) => void;
  onUpdateEdge: (id: string, updates: Partial<DiagramEdge>) => void;
  onDeleteNode: (id: string) => void;
  onDeleteEdge: (id: string) => void;
};

export function PropertiesPanel({
  selectedNode,
  selectedEdge,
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
    return (
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Connection</h3>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDeleteEdge(selectedEdge.id)}
            className="text-red-400 hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>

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
      </div>
    );
  }

  if (!selectedNode) return null;

  return (
    <div className="flex flex-col gap-4 p-4 overflow-y-auto">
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
