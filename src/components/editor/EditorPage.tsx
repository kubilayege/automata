"use client";

import { useParams } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { isConvexConfigured } from "@/components/providers/ConvexClientProvider";
import { useConvexForProject, isLocalProjectId } from "@/lib/project-id";
import { DiagramEditor } from "@/components/editor/DiagramEditor";
import type { Diagram, SimulationRun } from "@/lib/types";
import type { Id } from "../../../convex/_generated/dataModel";
import { createDefaultDiagram } from "@/lib/simulation/engine";
import { useLocalSimulationRuns } from "@/lib/simulation-runs";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const LOCAL_KEY = "automata-projects";

type LocalProject = {
  _id: string;
  name: string;
  diagram: Diagram;
  updatedAt: number;
};

function ConvexEditor({ projectId }: { projectId: string }) {
  const project = useQuery(api.projects.get, { id: projectId as Id<"projects"> });
  const diagram = useQuery(api.diagrams.getByProject, {
    projectId: projectId as Id<"projects">,
  });
  const saveDiagram = useMutation(api.diagrams.save);
  const runs = useQuery(api.simulationRuns.listByProject, {
    projectId: projectId as Id<"projects">,
  });
  const saveRun = useMutation(api.simulationRuns.save);
  const removeRun = useMutation(api.simulationRuns.remove);

  if (project === undefined || diagram === undefined) {
    return <LoadingState />;
  }

  if (!project || !diagram) {
    return <NotFoundState />;
  }

  const savedRuns: SimulationRun[] = (runs ?? []).map((r) => ({
    id: r._id,
    name: r.name,
    createdAt: r.createdAt ?? r._creationTime,
    totalSteps: r.totalSteps,
    series: r.series,
  }));

  return (
    <DiagramEditor
      projectId={projectId}
      projectName={project.name}
      initialDiagram={{ nodes: diagram.nodes, edges: diagram.edges }}
      onSave={async (d) => {
        await saveDiagram({
          projectId: projectId as Id<"projects">,
          nodes: d.nodes,
          edges: d.edges,
        });
      }}
      savedRuns={savedRuns}
      onSaveRun={async (run) => {
        await saveRun({
          projectId: projectId as Id<"projects">,
          name: run.name,
          totalSteps: run.totalSteps,
          series: run.series,
        });
      }}
      onDeleteRun={async (id) => {
        await removeRun({ id: id as Id<"simulationRuns"> });
      }}
    />
  );
}

function LocalEditor({ projectId }: { projectId: string }) {
  const [project, setProject] = useState<LocalProject | null>(null);
  const [loaded, setLoaded] = useState(false);
  const convexActive = isConvexConfigured();
  const { runs, saveRun, deleteRun } = useLocalSimulationRuns(projectId);

  useEffect(() => {
    try {
      const projects: LocalProject[] = JSON.parse(
        localStorage.getItem(LOCAL_KEY) ?? "[]",
      );
      const found = projects.find((p) => p._id === projectId);
      setProject(
        found ?? {
          _id: projectId,
          name: "Untitled",
          diagram: createDefaultDiagram(),
          updatedAt: Date.now(),
        },
      );
    } catch {
      setProject({
        _id: projectId,
        name: "Untitled",
        diagram: createDefaultDiagram(),
        updatedAt: Date.now(),
      });
    }
    setLoaded(true);
  }, [projectId]);

  if (!loaded || !project) return <LoadingState />;

  return (
    <>
      {convexActive && isLocalProjectId(projectId) && (
        <div className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-300">
          This is a local-only project.{" "}
          <Link href="/" className="underline hover:text-amber-200">
            Create a new project
          </Link>{" "}
          to save to the cloud.
        </div>
      )}
      <DiagramEditor
        projectId={projectId}
        projectName={project.name}
        initialDiagram={project.diagram}
        onSave={async (d) => {
          const projects: LocalProject[] = JSON.parse(
            localStorage.getItem(LOCAL_KEY) ?? "[]",
          );
          const idx = projects.findIndex((p) => p._id === projectId);
          const updated = {
            ...project,
            diagram: d,
            updatedAt: Date.now(),
          };
          if (idx >= 0) {
            projects[idx] = updated;
          } else {
            projects.push(updated);
          }
          localStorage.setItem(LOCAL_KEY, JSON.stringify(projects));
          setProject(updated);
        }}
        savedRuns={runs}
        onSaveRun={saveRun}
        onDeleteRun={deleteRun}
      />
    </>
  );
}

function LoadingState() {
  return (
    <div className="flex h-screen items-center justify-center bg-zinc-950">
      <div className="text-zinc-500 text-sm">Loading diagram...</div>
    </div>
  );
}

function NotFoundState() {
  return (
    <div className="flex h-screen flex-col items-center justify-center bg-zinc-950 gap-4">
      <p className="text-zinc-400">Project not found</p>
      <Link
        href="/"
        className="flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to projects
      </Link>
    </div>
  );
}

export function EditorPage() {
  const params = useParams();
  const projectId = params.id as string;

  if (isConvexConfigured() && useConvexForProject(projectId)) {
    return <ConvexEditor projectId={projectId} />;
  }
  return <LocalEditor projectId={projectId} />;
}
