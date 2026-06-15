"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  type Connection,
  type Node,
  type Edge,
  BackgroundVariant,
  Panel,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import type { Diagram, DiagramEdge, DiagramNode, NodeType, SimulationResult } from "@/lib/types";
import { runSimulation } from "@/lib/simulation/engine";
import { economyNodeTypes } from "./EconomyNode";
import { economyEdgeTypes } from "./FlowEdge";
import { NodePalette } from "./NodePalette";
import { PropertiesPanel } from "./PropertiesPanel";
import { SimulationPanel } from "./SimulationPanel";
import { Button } from "@/components/ui/button";
import { Save, ArrowLeft } from "lucide-react";
import Link from "next/link";

type DiagramEditorProps = {
  projectId: string;
  projectName: string;
  initialDiagram: Diagram;
  onSave: (diagram: Diagram) => Promise<void>;
};

function toFlowNodes(
  nodes: DiagramNode[],
  liveValues?: Record<string, number>,
  isSimulating?: boolean,
): Node[] {
  return nodes.map((n) => ({
    id: n.id,
    type: "economy",
    position: n.position,
    data: {
      ...n,
      liveValue: liveValues?.[n.id],
      isSimulating,
    },
  }));
}

function toFlowEdges(edges: DiagramEdge[], nodes: DiagramNode[]): Edge[] {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  return edges.map((e) => {
    const source = nodeById.get(e.source);
    return {
      id: e.id,
      source: e.source,
      target: e.target,
      type: "flow",
      data: {
        flowRate: e.flowRate,
        label: e.label,
        probability: e.probability,
        condition: e.condition,
        sourceType: source?.type,
        gateType: source?.gateType,
      },
    };
  });
}

function fromFlowNodes(nodes: Node[]): DiagramNode[] {
  return nodes.map((n) => {
    const data = n.data as DiagramNode & { liveValue?: number; isSimulating?: boolean };
    return {
      id: n.id,
      type: data.type,
      label: data.label,
      position: n.position,
      resourceType: data.resourceType,
      activationMode: data.activationMode,
      initialValue: data.initialValue,
      capacity: data.capacity,
      outputResourceType: data.outputResourceType,
      conversionRatio: data.conversionRatio,
      gateType: data.gateType,
      gateWeights: data.gateWeights,
      tradeRate: data.tradeRate,
    };
  });
}

function fromFlowEdges(edges: Edge[]): DiagramEdge[] {
  return edges.map((e) => {
    const data = e.data as {
      flowRate: number;
      label?: string;
      probability?: number;
      condition?: string;
    };
    return {
      id: e.id,
      source: e.source,
      target: e.target,
      flowRate: data?.flowRate ?? 1,
      label: data?.label,
      probability: data?.probability,
      condition: data?.condition,
    };
  });
}

let nodeCounter = 0;

function createNodeData(type: NodeType, position: { x: number; y: number }): DiagramNode {
  nodeCounter++;
  return {
    id: `${type}-${Date.now()}`,
    type,
    label: `${type.charAt(0).toUpperCase() + type.slice(1)} ${nodeCounter}`,
    position,
    resourceType: "gold",
    activationMode: "automatic",
    ...(type === "pool" ? { initialValue: 0, capacity: 100 } : {}),
    ...(type === "converter" ? { conversionRatio: 1, outputResourceType: "coins" } : {}),
    ...(type === "trader" ? { initialValue: 0, tradeRate: 1 } : {}),
    ...(type === "gate" ? { gateType: "probability" as const } : {}),
  };
}

function EditorCanvas({
  projectId,
  projectName,
  initialDiagram,
  onSave,
}: DiagramEditorProps) {
  const { screenToFlowPosition, fitView } = useReactFlow();
  const isDraggingRef = useRef(false);
  const hasFitView = useRef(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [totalSteps, setTotalSteps] = useState(100);
  const [isRunning, setIsRunning] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const liveValues = simResult?.steps[currentStep - 1]?.poolValues;

  const [nodes, setNodes, onNodesChange] = useNodesState(
    toFlowNodes(initialDiagram.nodes),
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState(
    toFlowEdges(initialDiagram.edges, initialDiagram.nodes),
  );

  useEffect(() => {
    if (!hasFitView.current) {
      fitView({ padding: 0.2, duration: 200 });
      hasFitView.current = true;
    }
  }, [fitView]);

  useEffect(() => {
    if (isDraggingRef.current) return;
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: {
          ...(n.data as DiagramNode),
          liveValue: liveValues?.[n.id],
          isSimulating: isRunning,
        },
      })),
    );
  }, [liveValues, isRunning, setNodes]);

  const diagramNodes = useMemo(() => fromFlowNodes(nodes), [nodes]);
  const diagramEdges = useMemo(() => fromFlowEdges(edges), [edges]);

  const nodeMeta = useMemo(() => {
    const map = new Map<string, { type: NodeType; gateType?: string }>();
    for (const n of diagramNodes) {
      map.set(n.id, { type: n.type, gateType: n.gateType });
    }
    return map;
  }, [diagramNodes]);

  useEffect(() => {
    setEdges((prev) => {
      let changed = false;
      const next = prev.map((e) => {
        const meta = nodeMeta.get(e.source);
        const data = e.data as {
          sourceType?: string;
          gateType?: string;
        };
        if (
          data?.sourceType === meta?.type &&
          data?.gateType === meta?.gateType
        ) {
          return e;
        }
        changed = true;
        return {
          ...e,
          data: {
            ...(e.data as object),
            sourceType: meta?.type,
            gateType: meta?.gateType,
          },
        };
      });
      return changed ? next : prev;
    });
  }, [nodeMeta, setEdges]);

  const selectedNode = useMemo(
    () => diagramNodes.find((n) => n.id === selectedNodeId) ?? null,
    [diagramNodes, selectedNodeId],
  );

  const selectedEdge = useMemo(
    () => diagramEdges.find((e) => e.id === selectedEdgeId) ?? null,
    [diagramEdges, selectedEdgeId],
  );

  const selectedEdgeSource = useMemo(
    () =>
      selectedEdge
        ? (diagramNodes.find((n) => n.id === selectedEdge.source) ?? null)
        : null,
    [diagramNodes, selectedEdge],
  );

  const poolLabels = useMemo(() => {
    const labels: Record<string, string> = {};
    for (const n of diagramNodes) {
      if (n.type === "pool" || n.type === "trader") {
        labels[n.id] = n.label;
      }
    }
    return labels;
  }, [diagramNodes]);

  const addNodeAt = useCallback(
    (type: NodeType, position: { x: number; y: number }) => {
      const newNode = createNodeData(type, position);
      setNodes((prev) => [
        ...prev,
        {
          id: newNode.id,
          type: "economy",
          position: newNode.position,
          data: newNode,
        },
      ]);
    },
    [setNodes],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      const sourceMeta = nodeMeta.get(connection.source!);
      const isGate = sourceMeta?.type === "gate";
      const newEdge: Edge = {
        id: `edge-${Date.now()}`,
        source: connection.source!,
        target: connection.target!,
        type: "flow",
        data: {
          flowRate: 1,
          label: isGate ? undefined : "1/s",
          sourceType: sourceMeta?.type,
          gateType: sourceMeta?.gateType,
          ...(isGate ? { probability: undefined, condition: undefined } : {}),
        },
      };
      setEdges((eds) => addEdge(newEdge, eds));
    },
    [setEdges, nodeMeta],
  );

  const handleAddNode = useCallback(
    (type: NodeType) => {
      const center = screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      });
      addNodeAt(type, {
        x: center.x + (Math.random() - 0.5) * 80,
        y: center.y + (Math.random() - 0.5) * 80,
      });
    },
    [addNodeAt, screenToFlowPosition],
  );

  const handleUpdateNode = useCallback(
    (id: string, updates: Partial<DiagramNode>) => {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === id
            ? { ...n, data: { ...(n.data as DiagramNode), ...updates } }
            : n,
        ),
      );
    },
    [setNodes],
  );

  const handleUpdateEdge = useCallback(
    (id: string, updates: Partial<DiagramEdge>) => {
      setEdges((prev) =>
        prev.map((e) =>
          e.id === id
            ? { ...e, data: { ...(e.data as object), ...updates } }
            : e,
        ),
      );
    },
    [setEdges],
  );

  const handleDeleteNode = useCallback(
    (id: string) => {
      setNodes((prev) => prev.filter((n) => n.id !== id));
      setEdges((prev) =>
        prev.filter((e) => e.source !== id && e.target !== id),
      );
      setSelectedNodeId(null);
    },
    [setNodes, setEdges],
  );

  const handleDeleteEdge = useCallback(
    (id: string) => {
      setEdges((prev) => prev.filter((e) => e.id !== id));
      setSelectedEdgeId(null);
    },
    [setEdges],
  );

  const handleSave = async () => {
    setSaving(true);
    await onSave({ nodes: diagramNodes, edges: diagramEdges });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const runFullSimulation = useCallback(() => {
    const result = runSimulation(
      { nodes: diagramNodes, edges: diagramEdges },
      totalSteps,
    );
    setSimResult(result);
    return result;
  }, [diagramNodes, diagramEdges, totalSteps]);

  const handlePlay = useCallback(() => {
    const result = simResult ?? runFullSimulation();
    if (!simResult) setSimResult(result);
    setIsRunning(true);
    setCurrentStep((s) => (s >= totalSteps ? 1 : s || 1));

    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setCurrentStep((s) => {
        if (s >= totalSteps) {
          setIsRunning(false);
          if (intervalRef.current) clearInterval(intervalRef.current);
          return totalSteps;
        }
        return s + 1;
      });
    }, 300);
  }, [simResult, runFullSimulation, totalSteps]);

  const handlePause = useCallback(() => {
    setIsRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
  }, []);

  const handleReset = useCallback(() => {
    setIsRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
    setSimResult(null);
    setCurrentStep(0);
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: { ...(n.data as DiagramNode), liveValue: undefined, isSimulating: false },
      })),
    );
  }, [setNodes]);

  const handleStep = useCallback(() => {
    const result = simResult ?? runFullSimulation();
    if (!simResult) setSimResult(result);
    setCurrentStep((s) => Math.min(s + 1, totalSteps));
  }, [simResult, runFullSimulation, totalSteps]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setIsDragOver(true);
  }, []);

  const onDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const type = e.dataTransfer.getData("application/automata-node") as NodeType;
      if (!type) return;
      const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      addNodeAt(type, position);
    },
    [screenToFlowPosition, addNodeAt],
  );

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return (
    <div className="flex h-screen bg-zinc-950">
      <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900/50">
        <div className="border-b border-zinc-800 p-3">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-zinc-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Projects
          </Link>
        </div>
        <NodePalette onAddNode={handleAddNode} />
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-4 border-b border-zinc-800 bg-zinc-900/30 px-4 py-3">
          <h1 className="truncate text-lg font-semibold text-white">
            {projectName}
          </h1>
          <span className="font-mono text-xs text-zinc-600">{projectId}</span>
          <div className="ml-auto flex items-center gap-2">
            {saved && <span className="text-xs text-emerald-400">Saved</span>}
            <Button
              variant="secondary"
              size="sm"
              onClick={handleSave}
              disabled={saving}
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </header>

        <div className="relative flex-1">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeDragStart={() => {
              isDraggingRef.current = true;
            }}
            onNodeDragStop={() => {
              isDraggingRef.current = false;
            }}
            onNodeClick={(_, node) => {
              setSelectedNodeId(node.id);
              setSelectedEdgeId(null);
            }}
            onEdgeClick={(_, edge) => {
              setSelectedEdgeId(edge.id);
              setSelectedNodeId(null);
            }}
            onPaneClick={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            nodeTypes={economyNodeTypes}
            edgeTypes={economyEdgeTypes}
            snapToGrid
            snapGrid={[16, 16]}
            panOnDrag={[1, 2]}
            selectionOnDrag
            selectNodesOnDrag={false}
            nodeDragThreshold={1}
            elevateNodesOnSelect
            elevateEdgesOnSelect
            className="bg-zinc-950"
            defaultEdgeOptions={{ type: "flow" }}
          >
            <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="#27272a" />
            <Controls className="!border-zinc-700 !bg-zinc-900 !shadow-lg [&>button]:!border-zinc-700 [&>button]:!bg-zinc-800 [&>button]:!text-zinc-300 [&>button:hover]:!bg-zinc-700" />
            <MiniMap
              className="!border-zinc-700 !bg-zinc-900"
              nodeColor="#52525b"
              maskColor="rgba(0,0,0,0.6)"
            />
            <svg>
              <defs>
                <marker
                  id="arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth={6}
                  markerHeight={6}
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#52525b" />
                </marker>
              </defs>
            </svg>
            {isDragOver && (
              <Panel position="top-center" className="pointer-events-none mt-4">
                <div className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-sm text-indigo-300">
                  Drop to place node
                </div>
              </Panel>
            )}
            <Panel position="bottom-left" className="px-2 text-[10px] text-zinc-600">
              Drag elements from sidebar · Connect handles · Middle-click to pan
            </Panel>
          </ReactFlow>
        </div>
      </main>

      <aside className="flex w-72 shrink-0 flex-col border-l border-zinc-800 bg-zinc-900/50">
        <div className="flex-1 overflow-hidden border-b border-zinc-800">
          <PropertiesPanel
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            selectedEdgeSource={selectedEdgeSource}
            poolLabels={poolLabels}
            onUpdateNode={handleUpdateNode}
            onUpdateEdge={handleUpdateEdge}
            onDeleteNode={handleDeleteNode}
            onDeleteEdge={handleDeleteEdge}
          />
        </div>
        <div className="h-80 overflow-hidden">
          <SimulationPanel
            isRunning={isRunning}
            currentStep={currentStep}
            totalSteps={totalSteps}
            result={simResult}
            onPlay={handlePlay}
            onPause={handlePause}
            onReset={handleReset}
            onStep={handleStep}
            onSetTotalSteps={setTotalSteps}
            poolLabels={poolLabels}
          />
        </div>
      </aside>
    </div>
  );
}

export function DiagramEditor(props: DiagramEditorProps) {
  return (
    <ReactFlowProvider>
      <EditorCanvas {...props} />
    </ReactFlowProvider>
  );
}
