"use client";

import { Sparkles, FlaskConical, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface AiModeBadgeProps {
  mode: "live" | "demo";
  model?: string;
  provider?: string;
  compact?: boolean;
  className?: string;
}

export function AiModeBadge({
  mode,
  model,
  compact = false,
  className,
}: AiModeBadgeProps) {
  if (mode === "live") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-emerald-300",
          className
        )}
        title="Connected to live OpenAI-compatible AI backend"
      >
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
        <Sparkles className="h-3 w-3" />
        {compact ? "Live AI" : `Live AI${model ? ` · ${model}` : ""}`}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-amber-200",
        className
      )}
      title="No server OPENAI_API_KEY configured — transparently running local smart Demo Mode"
    >
      <FlaskConical className="h-3 w-3 text-amber-300" />
      {compact ? "Demo Mode" : "Demo Mode · Simulated AI"}
    </span>
  );
}

export function DemoModeBanner({
  mode,
  notice,
  className,
}: {
  mode: "live" | "demo";
  notice?: string | null;
  className?: string;
}) {
  if (mode === "live" && !notice) return null;

  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-amber-100/90",
        className
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
      <p>
        <span className="font-semibold text-amber-200">Demo Mode Active: </span>
        {notice ||
          "No live AI API key is currently configured on the server. Responses are generated transparently by TaskPilot's local smart engine grounded in your real PostgreSQL tasks. Add OPENAI_API_KEY in server environment variables to switch to live LLM responses automatically."}
      </p>
    </div>
  );
}
