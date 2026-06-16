"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { isConvexConfigured } from "@/components/providers/ConvexClientProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Workflow, Clock, Zap, ArrowRight } from "lucide-react";
import Link from "next/link";
import type { Id } from "../../../convex/_generated/dataModel";
import { createDefaultDiagram } from "@/lib/simulation/engine";
import { decodeDiagram } from "@/lib/share";
import type { Diagram } from "@/lib/types";

type LocalProject = {
  _id: string;
  name: string;
  description?: string;
  updatedAt: number;
  createdAt: number;
  diagram: Diagram;
};

const LOCAL_KEY = "automata-projects";

function loadLocalProjects(): LocalProject[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveLocalProjects(projects: LocalProject[]) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(projects));
}

function ConvexDashboard() {
  const projects = useQuery(api.projects.list);
  const createProject = useMutation(api.projects.create);
  const deleteProject = useMutation(api.projects.remove);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    await createProject({ name: newName.trim() });
    setNewName("");
    setCreating(false);
  };

  return (
    <DashboardShell
      projects={projects ?? []}
      loading={projects === undefined}
      newName={newName}
      setNewName={setNewName}
      creating={creating}
      onCreate={handleCreate}
      onDelete={(id) => deleteProject({ id: id as Id<"projects"> })}
    />
  );
}

function LocalDashboard() {
  const [projects, setProjects] = useState<LocalProject[]>(loadLocalProjects);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreate = () => {
    if (!newName.trim()) return;
    setCreating(true);
    const now = Date.now();
    const project: LocalProject = {
      _id: `local-${now}`,
      name: newName.trim(),
      createdAt: now,
      updatedAt: now,
      diagram: createDefaultDiagram(),
    };
    const updated = [project, ...projects];
    setProjects(updated);
    saveLocalProjects(updated);
    setNewName("");
    setCreating(false);
  };

  const handleDelete = (id: string) => {
    const updated = projects.filter((p) => p._id !== id);
    setProjects(updated);
    saveLocalProjects(updated);
  };

  return (
    <DashboardShell
      projects={projects}
      loading={false}
      newName={newName}
      setNewName={setNewName}
      creating={creating}
      onCreate={handleCreate}
      onDelete={handleDelete}
      localMode
    />
  );
}

type DashboardShellProps = {
  projects: Array<{
    _id: string;
    name: string;
    description?: string;
    updatedAt: number;
  }>;
  loading: boolean;
  newName: string;
  setNewName: (v: string) => void;
  creating: boolean;
  onCreate: () => void;
  onDelete: (id: string) => void;
  localMode?: boolean;
};

function DashboardShell({
  projects,
  loading,
  newName,
  setNewName,
  creating,
  onCreate,
  onDelete,
  localMode,
}: DashboardShellProps) {
  return (
    <div className="min-h-screen bg-zinc-950">
      <header className="border-b border-zinc-800 bg-zinc-900/50">
        <div className="max-w-5xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold text-lg">
              A
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Automata</h1>
              <p className="text-sm text-zinc-500">
                Design & simulate game economies
              </p>
            </div>
          </div>
          {localMode ? (
            <span className="text-xs text-amber-500 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
              Local mode — connect Convex for cloud sync
            </span>
          ) : (
            <span className="text-xs text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
              Cloud sync enabled
            </span>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <ToolHero />

        <div className="flex items-center gap-2 mb-3 mt-10">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
            Saved projects
          </h2>
          <span className="text-[11px] text-zinc-600">
            (optional — for work you want to keep across devices)
          </span>
        </div>
        <div className="flex items-center gap-3 mb-8">
          <Input
            placeholder="New project name..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onCreate()}
            className="max-w-sm"
          />
          <Button onClick={onCreate} disabled={creating || !newName.trim()}>
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-36 rounded-xl bg-zinc-900 animate-pulse border border-zinc-800"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-20">
            <Workflow className="h-12 w-12 text-zinc-700 mx-auto mb-4" />
            <h2 className="text-lg font-medium text-zinc-400 mb-2">
              No projects yet
            </h2>
            <p className="text-sm text-zinc-600 max-w-md mx-auto">
              Create your first economy diagram. Model resource flows with
              sources, pools, drains, converters, gates, and traders.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <div
                key={project._id}
                className="group relative rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 hover:border-zinc-700 hover:bg-zinc-900 transition-all"
              >
                <Link href={`/editor/${project._id}`} className="block">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400">
                      <Workflow className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-white truncate group-hover:text-indigo-300 transition-colors">
                        {project.name}
                      </h3>
                      {project.description && (
                        <p className="text-sm text-zinc-500 truncate mt-0.5">
                          {project.description}
                        </p>
                      )}
                      <div className="flex items-center gap-1 mt-2 text-xs text-zinc-600">
                        <Clock className="h-3 w-3" />
                        {new Date(project.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                </Link>
                <button
                  onClick={() => onDelete(project._id)}
                  className="absolute top-3 right-3 p-1.5 rounded-lg text-zinc-600 hover:text-red-400 hover:bg-zinc-800 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function ToolHero() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);

  const handleOpen = () => {
    const decoded = decodeDiagram(code);
    if (!decoded) {
      setError(true);
      return;
    }
    // The /s page reads the diagram straight from the URL hash.
    const hashIndex = code.lastIndexOf("#");
    const raw = hashIndex >= 0 ? code.slice(hashIndex + 1) : code;
    const match = raw.match(/(?:^|[?&])d=([^&]+)/);
    const payload = match ? match[1] : raw;
    router.push(`/s#d=${payload}`);
  };

  return (
    <div className="rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/10 to-transparent p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-md">
          <div className="mb-1.5 flex items-center gap-2">
            <Zap className="h-5 w-5 text-indigo-400" />
            <h2 className="text-lg font-semibold text-white">
              Open the editor
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-zinc-400">
            No sign-up needed. Your diagram is saved in this browser and lives
            inside a shareable link — paste it anywhere to hand off an exact
            copy.
          </p>
        </div>
        <Link href="/s" className="shrink-0">
          <Button size="lg" className="w-full sm:w-auto">
            New diagram
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      <div className="mt-5 border-t border-indigo-500/15 pt-4">
        <label className="mb-1.5 block text-xs font-medium text-zinc-400">
          Open from a shared code or link
        </label>
        <div className="flex items-center gap-2">
          <Input
            placeholder="Paste a share link or code…"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(false);
            }}
            onKeyDown={(e) => e.key === "Enter" && code.trim() && handleOpen()}
            className="font-mono text-xs"
          />
          <Button
            variant="secondary"
            onClick={handleOpen}
            disabled={!code.trim()}
          >
            Open
          </Button>
        </div>
        {error && (
          <p className="mt-1.5 text-xs text-red-400">
            That doesn&apos;t look like a valid Automata code.
          </p>
        )}
      </div>
    </div>
  );
}

export function Dashboard() {
  if (isConvexConfigured()) {
    return <ConvexDashboard />;
  }
  return <LocalDashboard />;
}
