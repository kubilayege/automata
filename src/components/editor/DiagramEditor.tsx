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
  useStore,
  ReactFlowProvider,
  type Connection,
  type Node,
  type Edge,
  BackgroundVariant,
  Panel,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import type {
  Diagram,
  DiagramEdge,
  DiagramNode,
  NodeType,
  SimulationResult,
  SimulationRun,
  SimulationRunInput,
} from "@/lib/types";
import { runSimulation } from "@/lib/simulation/engine";
import { computeAlignment, type NodeBox } from "@/lib/alignment";
import { economyNodeTypes } from "./EconomyNode";
import { economyEdgeTypes } from "./FlowEdge";
import { NodePalette } from "./NodePalette";
import { PropertiesPanel } from "./PropertiesPanel";
import { SimulationPanel } from "./SimulationPanel";
import { SimulationCharts } from "./SimulationCharts";
import { ShareMenu } from "./ShareMenu";
import { Button } from "@/components/ui/button";
import { Save, ArrowLeft } from "lucide-react";
import Link from "next/link";

type DiagramEditorProps = {
  projectId: string;
  projectName: string;
  initialDiagram: Diagram;
  onSave: (diagram: Diagram) => Promise<void>;
  /** Optional banner/controls rendered at the left of the toolbar. */
  backHref?: string;
  /** Saved simulation runs for this project, newest first. */
  savedRuns?: SimulationRun[];
  /** Persist the current run for later viewing. Omit to hide the Save button. */
  onSaveRun?: (run: SimulationRunInput) => Promise<void>;
  onDeleteRun?: (id: string) => Promise<void>;
};

// Default node footprint when React Flow hasn't measured a node yet.
const NODE_W = 168;
const NODE_H = 92;

function AlignmentGuides({
  guidesX,
  guidesY,
}: {
  guidesX: number[];
  guidesY: number[];
}) {
  const transform = useStore((s) => s.transform);
  if (guidesX.length === 0 && guidesY.length === 0) return null;
  const [tx, ty, zoom] = transform;
  return (
    <svg className="pointer-events-none absolute inset-0 z-20 h-full w-full">
      {guidesX.map((gx, i) => {
        const sx = gx * zoom + tx;
        return (
          <line
            key={`x${i}`}
            x1={sx}
            y1={0}
            x2={sx}
            y2="100%"
            stroke="#6366f1"
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        );
      })}
      {guidesY.map((gy, i) => {
        const sy = gy * zoom + ty;
        return (
          <line
            key={`y${i}`}
            x1={0}
            y1={sy}
            x2="100%"
            y2={sy}
            stroke="#6366f1"
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        );
      })}
    </svg>
  );
}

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
  backHref = "/",
  savedRuns = [],
  onSaveRun,
  onDeleteRun,
}: DiagramEditorProps) {
  const { screenToFlowPosition, fitView } = useReactFlow();
  const isDraggingRef = useRef(false);
  const hasFitView = useRef(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [autoSaved, setAutoSaved] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [guides, setGuides] = useState<{ x: number[]; y: number[] }>({
    x: [],
    y: [],
  });

  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [totalSteps, setTotalSteps] = useState(100);
  const [isRunning, setIsRunning] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Charts dock + node tracking. Pools/traders are tracked by default; the set
  // below records the ones the user has explicitly turned off, so newly added
  // pools start tracked and deletions need no cleanup.
  const [chartsOpen, setChartsOpen] = useState(false);
  const [untrackedIds, setUntrackedIds] = useState<Set<string>>(new Set());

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

  // Pools and traders are the nodes whose values can be charted/tracked.
  const trackableNodes = useMemo(
    () =>
      diagramNodes
        .filter((n) => n.type === "pool" || n.type === "trader")
        .map((n) => ({ id: n.id, label: n.label })),
    [diagramNodes],
  );

  const trackedIds = useMemo(
    () => trackableNodes.filter((n) => !untrackedIds.has(n.id)).map((n) => n.id),
    [trackableNodes, untrackedIds],
  );

  const handleToggleTracked = useCallback((id: string) => {
    setUntrackedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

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

  const handleDuplicateNode = useCallback(
    (id: string) => {
      const source = nodes.find((n) => n.id === id);
      if (!source) return;
      const data = source.data as DiagramNode;
      const newId = `${data.type}-${Date.now()}`;
      const clone: Node = {
        id: newId,
        type: "economy",
        position: { x: source.position.x + 32, y: source.position.y + 32 },
        data: { ...data, id: newId, label: `${data.label} copy` },
      };
      setNodes((prev) => [...prev, clone]);
      setSelectedNodeId(newId);
      setSelectedEdgeId(null);
    },
    [nodes, setNodes],
  );

  // Keyboard ergonomics: Delete removes the selection, Cmd/Ctrl+D duplicates.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (typing) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedNodeId) {
          e.preventDefault();
          handleDeleteNode(selectedNodeId);
        } else if (selectedEdgeId) {
          e.preventDefault();
          handleDeleteEdge(selectedEdgeId);
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
        if (selectedNodeId) {
          e.preventDefault();
          handleDuplicateNode(selectedNodeId);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    selectedNodeId,
    selectedEdgeId,
    handleDeleteNode,
    handleDeleteEdge,
    handleDuplicateNode,
  ]);

  const handleSave = async () => {
    setSaving(true);
    await onSave({ nodes: diagramNodes, edges: diagramEdges });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const getDiagram = useCallback(
    (): Diagram => ({ nodes: diagramNodes, edges: diagramEdges }),
    [diagramNodes, diagramEdges],
  );

  const loadDiagram = useCallback(
    (d: Diagram) => {
      setIsRunning(false);
      if (intervalRef.current) clearInterval(intervalRef.current);
      setSimResult(null);
      setCurrentStep(0);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setNodes(toFlowNodes(d.nodes));
      setEdges(toFlowEdges(d.edges, d.nodes));
      requestAnimationFrame(() => fitView({ padding: 0.2, duration: 300 }));
    },
    [setNodes, setEdges, fitView],
  );

  // Debounced autosave so work is never lost — the manual Save button is just a backup.
  const skipFirstSave = useRef(true);
  useEffect(() => {
    if (skipFirstSave.current) {
      skipFirstSave.current = false;
      return;
    }
    const handle = setTimeout(() => {
      onSave({ nodes: diagramNodes, edges: diagramEdges })
        .then(() => {
          setAutoSaved(true);
          setTimeout(() => setAutoSaved(false), 1200);
        })
        .catch(() => {});
    }, 800);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diagramNodes, diagramEdges]);

  // Alignment guides: snap the dragged node to other nodes' edges/centers.
  const handleNodeDrag = useCallback(
    (_: unknown, dragged: Node) => {
      const draggedBox: NodeBox = {
        id: dragged.id,
        x: dragged.position.x,
        y: dragged.position.y,
        w: dragged.measured?.width ?? NODE_W,
        h: dragged.measured?.height ?? NODE_H,
      };
      const others: NodeBox[] = nodes
        .filter((n) => n.id !== dragged.id)
        .map((n) => ({
          id: n.id,
          x: n.position.x,
          y: n.position.y,
          w: n.measured?.width ?? NODE_W,
          h: n.measured?.height ?? NODE_H,
        }));

      const result = computeAlignment(draggedBox, others, 6);
      setGuides({ x: result.guidesX, y: result.guidesY });

      if (result.x !== null || result.y !== null) {
        setNodes((prev) =>
          prev.map((n) =>
            n.id === dragged.id
              ? {
                  ...n,
                  position: {
                    x: result.x ?? n.position.x,
                    y: result.y ?? n.position.y,
                  },
                }
              : n,
          ),
        );
      }
    },
    [nodes, setNodes],
  );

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
    setChartsOpen(true);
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

  // Scrubbing the chart timeline pauses playback and jumps to that step.
  const handleScrub = useCallback(
    (step: number) => {
      setIsRunning(false);
      if (intervalRef.current) clearInterval(intervalRef.current);
      setCurrentStep(Math.max(0, Math.min(step, totalSteps)));
    },
    [totalSteps],
  );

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
    <div className="flex h-screen flex-col bg-zinc-950">
      <header className="flex shrink-0 items-center gap-3 border-b border-zinc-800 bg-zinc-900/40 px-4 py-2.5">
        <Link
          href={backHref}
          className="flex shrink-0 items-center gap-1.5 text-sm text-zinc-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">
            {backHref === "/" ? "Projects" : "Home"}
          </span>
        </Link>
        <div className="mx-1 h-5 w-px shrink-0 bg-zinc-800" />
        <h1 className="min-w-0 truncate text-base font-semibold text-white">
          {projectName}
        </h1>
        <span className="hidden shrink-0 font-mono text-xs text-zinc-600 lg:inline">
          {projectId}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {saved ? (
            <span className="text-xs text-emerald-400">Saved</span>
          ) : (
            autoSaved && <span className="text-xs text-zinc-500">Auto-saved</span>
          )}
          <ShareMenu getDiagram={getDiagram} onLoad={loadDiagram} />
          <Button
            variant="secondary"
            size="sm"
            onClick={handleSave}
            disabled={saving}
          >
            <Save className="h-4 w-4" />
            <span className="hidden sm:inline">
              {saving ? "Saving..." : "Save"}
            </span>
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-60 shrink-0 flex-col overflow-y-auto border-r border-zinc-800 bg-zinc-900/50 sm:flex">
          <NodePalette onAddNode={handleAddNode} />
        </aside>

        <main className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeDragStart={() => {
              isDraggingRef.current = true;
            }}
            onNodeDrag={handleNodeDrag}
            onNodeDragStop={() => {
              isDraggingRef.current = false;
              setGuides({ x: [], y: [] });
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
            deleteKeyCode={null}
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
              Drag from sidebar · Connect handles · ⌫ delete · ⌘D duplicate · Middle-click to pan
            </Panel>
          </ReactFlow>
            <AlignmentGuides guidesX={guides.x} guidesY={guides.y} />
          </div>

          {chartsOpen && (
            <SimulationCharts
              result={simResult}
              currentStep={currentStep}
              totalSteps={totalSteps}
              trackableNodes={trackableNodes}
              trackedIds={trackedIds}
              onToggleTracked={handleToggleTracked}
              onScrub={handleScrub}
              onClear={handleReset}
              onClose={() => setChartsOpen(false)}
              savedRuns={savedRuns}
              onSaveRun={onSaveRun}
              onDeleteRun={onDeleteRun}
            />
          )}
        </main>

        <aside className="flex w-72 shrink-0 flex-col border-l border-zinc-800 bg-zinc-900/50 lg:w-80">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden border-b border-zinc-800">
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
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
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
              chartsOpen={chartsOpen}
              onToggleCharts={() => setChartsOpen((o) => !o)}
              trackedCount={trackedIds.length}
            />
          </div>
        </aside>
      </div>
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
