"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Share2, Copy, Check, Link2, ClipboardPaste } from "lucide-react";
import type { Diagram } from "@/lib/types";
import { buildShareUrl, encodeDiagram, decodeDiagram } from "@/lib/share";

type ShareMenuProps = {
  getDiagram: () => Diagram;
  onLoad: (diagram: Diagram) => void;
};

export function ShareMenu({ getDiagram, onLoad }: ShareMenuProps) {
  const [open, setOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState<"url" | "code" | null>(null);
  const [importValue, setImportValue] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Recompute the share url each time the menu opens, so it reflects current state.
  const handleToggle = () => {
    if (!open) {
      setShareUrl(buildShareUrl(getDiagram()));
      setImportValue("");
      setImportError(null);
      setCopied(null);
    }
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const copy = async (text: string, which: "url" | "code") => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for non-secure contexts.
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(which);
    setTimeout(() => setCopied(null), 1800);
  };

  const handleImport = () => {
    const decoded = decodeDiagram(importValue);
    if (!decoded) {
      setImportError("Not a valid Automata code or share link.");
      return;
    }
    onLoad(decoded);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <Button variant="secondary" size="sm" onClick={handleToggle}>
        <Share2 className="h-4 w-4" />
        Share
      </Button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-xl border border-zinc-700 bg-zinc-900 p-4 shadow-2xl">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            <Link2 className="h-3.5 w-3.5" />
            Share link
          </div>
          <p className="mb-2 text-[11px] leading-relaxed text-zinc-500">
            The entire diagram is encoded in this link — no account needed.
            Anyone who opens it gets an exact copy.
          </p>
          <div className="flex items-center gap-1.5">
            <input
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 font-mono text-[11px] text-zinc-300 outline-none focus:border-indigo-500"
            />
            <Button size="sm" variant="secondary" onClick={() => copy(shareUrl, "url")}>
              {copied === "url" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>

          <button
            onClick={() => copy(encodeDiagram(getDiagram()), "code")}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-zinc-800 px-2 py-1.5 text-[11px] text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200"
          >
            {copied === "code" ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" /> Code copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy code only
              </>
            )}
          </button>

          <div className="my-3 h-px bg-zinc-800" />

          <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            <ClipboardPaste className="h-3.5 w-3.5" />
            Open from code
          </div>
          <textarea
            value={importValue}
            onChange={(e) => {
              setImportValue(e.target.value);
              setImportError(null);
            }}
            placeholder="Paste a share link or code…"
            rows={2}
            className="w-full resize-none rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 font-mono text-[11px] text-zinc-300 outline-none focus:border-indigo-500"
          />
          {importError && (
            <p className="mt-1 text-[11px] text-red-400">{importError}</p>
          )}
          <Button
            size="sm"
            className="mt-2 w-full"
            onClick={handleImport}
            disabled={!importValue.trim()}
          >
            Load diagram
          </Button>
          <p className="mt-1.5 text-[10px] text-zinc-600">
            This replaces the current canvas.
          </p>
        </div>
      )}
    </div>
  );
}
