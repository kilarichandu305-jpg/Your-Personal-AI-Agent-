"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Send,
  Loader2,
  Trash2,
  Plus,
  CheckCircle2,
  Sparkles,
  User,
  Clock,
} from "lucide-react";
import { format } from "date-fns";
import type { GeneratedTaskItem } from "@/db/schema";
import type { AiStatusInfo } from "@/lib/ai";
import type { DashboardStats } from "@/lib/analytics";
import { cn, formatMinutes } from "@/lib/utils";
import { AiModeBadge, DemoModeBanner } from "@/components/ai-mode-badge";
import { MarkdownText } from "@/components/markdown-text";
import { PriorityBadge } from "@/components/task-badges";
import { useToast } from "@/components/toast-provider";

interface ChatItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestedTasks: GeneratedTaskItem[] | null;
  usedAiMode: string;
  createdAt: string;
}

const STARTER_PROMPTS = [
  "What should I do today?",
  "Create a study plan for me.",
  "Which task is most important?",
  "Help me manage my deadlines.",
  "Break my project into smaller tasks.",
  "Give me a productivity improvement plan.",
];

export default function AssistantPage() {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatusInfo>({
    configured: false,
    mode: "demo",
    provider: "Demo Mode",
    model: "deterministic-planner-v1",
    label: "Demo Mode",
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [addingId, setAddingId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  };

  const tmpCounterRef = useRef(0);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/chat", { cache: "no-store" })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setMessages(data.messages || []);
        setStats(data.stats || null);
        if (data.aiStatus) setAiStatus(data.aiStatus);
        scrollToBottom();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setInput("");
    setSending(true);
    setNotice(null);

    tmpCounterRef.current += 1;
    const optimisticUser: ChatItem = {
      id: `tmp-${tmpCounterRef.current}`,
      role: "user",
      content: trimmed,
      suggestedTasks: null,
      usedAiMode: "live",
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    scrollToBottom();

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
        toast({
          title: "Assistant error",
          description: data.error || "Please try sending again.",
          variant: "error",
        });
        return;
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        data.userMessage,
        data.assistantMessage,
      ]);
      if (data.notice) setNotice(data.notice);
      scrollToBottom();
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      toast({
        title: "Network error",
        description: "Unable to reach TaskPilot AI Assistant.",
        variant: "error",
      });
    } finally {
      setSending(false);
    }
  }, [sending, toast]);

  async function handleAddSuggestedTask(task: GeneratedTaskItem) {
    if (addedIds.has(task.id) || addingId) return;
    setAddingId(task.id);
    try {
      const res = await fetch("/api/tasks/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "ai_chat",
          tasks: [
            {
              id: task.id,
              title: task.title,
              description: task.description,
              priority: task.priority,
              category: task.category,
              dueDate: task.dueDate,
              estimatedMinutes: task.estimatedMinutes,
            },
          ],
        }),
      });
      if (!res.ok) {
        toast({ title: "Could not add task", variant: "error" });
        return;
      }
      setAddedIds((prev) => new Set(prev).add(task.id));
      window.dispatchEvent(new CustomEvent("taskpilot:tasks-changed"));
      toast({
        title: "Added to Dashboard!",
        description: task.title,
        variant: "success",
      });
    } finally {
      setAddingId(null);
    }
  }

  async function handleClearChat() {
    if (clearing || messages.length === 0) return;
    setClearing(true);
    try {
      const res = await fetch("/api/ai/chat", { method: "DELETE" });
      if (!res.ok) return;
      setMessages([]);
      setNotice(null);
      toast({ title: "Conversation cleared", variant: "info" });
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="animate-fade-up flex h-[calc(100vh-8rem)] min-h-[560px] flex-col gap-4">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-violet-400/35 bg-[#050814] shadow-lg shadow-violet-950/50">
            <Image
              src="/images/ai-assistant-orb.png"
              alt="TaskPilot AI Assistant"
              fill
              className="object-cover"
            />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-extrabold text-white sm:text-xl">
                TaskPilot AI Assistant
              </h2>
              <AiModeBadge mode={aiStatus.mode} model={aiStatus.model} compact />
            </div>
            <p className="text-xs text-slate-400">
              {stats
                ? `Synced with your live workspace: ${stats.pendingTasks} pending · ${stats.overdueTasks} overdue · ${stats.productivityPercentage}% productivity`
                : "Grounded in your real-time task inventory"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClearChat}
          disabled={clearing || messages.length === 0}
          className="btn-glass inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear Chat
        </button>
      </div>

      <DemoModeBanner mode={aiStatus.mode} notice={notice} />

      {/* Main Glass Chat Console */}
      <div className="glass-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-white/12">
        {/* Scrollable Message Thread */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center">
              <div className="animate-float-slow relative h-20 w-20 overflow-hidden rounded-3xl border border-white/15 bg-[#050814] shadow-2xl shadow-blue-950/60">
                <Image
                  src="/images/ai-assistant-orb.png"
                  alt="TaskPilot AI Assistant Orb"
                  fill
                  className="object-cover"
                />
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-white">
                How can I help you plan smarter today?
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400 sm:text-sm">
                I have read-access to your live TaskPilot tasks, deadlines, and
                priorities. Pick a prompt below or ask anything in plain English.
              </p>
              <div className="mt-6 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                {STARTER_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-left text-xs font-medium text-slate-200 transition hover:border-violet-400/45 hover:bg-violet-500/15 hover:text-white"
                  >
                    <Sparkles className="mr-1.5 inline h-3 w-3 text-sky-400" />
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex items-start gap-3",
                      isUser && "flex-row-reverse"
                    )}
                  >
                    {isUser ? (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow">
                        <User className="h-4 w-4" />
                      </div>
                    ) : (
                      <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-xl border border-violet-400/35 bg-[#050814]">
                        <Image
                          src="/images/ai-assistant-orb.png"
                          alt="AI"
                          fill
                          className="object-cover"
                        />
                      </div>
                    )}

                    <div
                      className={cn(
                        "max-w-[85%] space-y-3 sm:max-w-[76%]",
                        isUser && "items-end text-right"
                      )}
                    >
                      <div
                        className={cn(
                          "rounded-2xl px-4 py-3 text-left shadow-lg",
                          isUser
                            ? "rounded-tr-sm border border-blue-400/30 bg-gradient-to-br from-blue-600/85 via-indigo-600/85 to-violet-600/85 text-sm text-white"
                            : "rounded-tl-sm border border-white/10 bg-white/[0.045] text-slate-100"
                        )}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap leading-relaxed">
                            {msg.content}
                          </p>
                        ) : (
                          <MarkdownText content={msg.content} />
                        )}
                      </div>

                      {/* One-Click Suggested Tasks inside Assistant replies */}
                      {!isUser &&
                        msg.suggestedTasks &&
                        msg.suggestedTasks.length > 0 && (
                          <div className="space-y-2 rounded-2xl border border-violet-400/20 bg-violet-500/[0.06] p-3 text-left">
                            <p className="flex items-center gap-1.5 text-[11px] font-bold text-violet-200">
                              <Sparkles className="h-3 w-3 text-sky-300" />
                              Suggested Actionable Tasks (1-Click Add)
                            </p>
                            {msg.suggestedTasks.map((st) => {
                              const alreadyAdded = addedIds.has(st.id);
                              const busy = addingId === st.id;
                              return (
                                <div
                                  key={st.id}
                                  className="flex flex-col justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#070c1c]/80 p-3 sm:flex-row sm:items-center"
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-semibold text-white">
                                      {st.title}
                                    </p>
                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                                      <PriorityBadge priority={st.priority} />
                                      <span>{st.category}</span>
                                      <span className="inline-flex items-center gap-0.5">
                                        <Clock className="h-2.5 w-2.5" />
                                        {formatMinutes(st.estimatedMinutes)}
                                      </span>
                                      <span>Due {st.dueDate}</span>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={alreadyAdded || busy}
                                    onClick={() => handleAddSuggestedTask(st)}
                                    className={cn(
                                      "inline-flex shrink-0 items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition",
                                      alreadyAdded
                                        ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                                        : "btn-electric"
                                    )}
                                  >
                                    {busy ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : alreadyAdded ? (
                                      <CheckCircle2 className="h-3 w-3" />
                                    ) : (
                                      <Plus className="h-3 w-3" />
                                    )}
                                    {alreadyAdded ? "Added" : "Add Task"}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                      <div
                        className={cn(
                          "flex items-center gap-2 text-[10px] text-slate-500",
                          isUser && "justify-end"
                        )}
                      >
                        <span>
                          {format(new Date(msg.createdAt), "h:mm a")}
                        </span>
                        {!isUser && (
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 font-medium",
                              msg.usedAiMode === "live"
                                ? "bg-emerald-500/10 text-emerald-300"
                                : "bg-amber-500/10 text-amber-200/90"
                            )}
                          >
                            {msg.usedAiMode === "live" ? "Live AI" : "Demo Mode"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-start gap-3">
                  <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-xl border border-violet-400/35 bg-[#050814]">
                    <Image
                      src="/images/ai-assistant-orb.png"
                      alt="AI thinking"
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.045] px-4 py-3 text-xs text-sky-200">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Analyzing your tasks &amp; drafting guidance...</span>
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </>
          )}
        </div>

        {/* Bottom Starter Chips + Composer */}
        <div className="border-t border-white/[0.08] bg-[#050918]/85 p-3 sm:p-4">
          {messages.length > 0 && (
            <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1">
              {STARTER_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => sendMessage(q)}
                  className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-slate-300 transition hover:border-sky-400/45 hover:bg-sky-500/12 hover:text-white disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              maxLength={1500}
              placeholder="Ask TaskPilot AI Assistant anything about your tasks, deadlines, or study plans..."
              className="glass-input flex-1 rounded-2xl px-4 py-3 text-sm"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="btn-electric flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:w-auto sm:px-5"
              aria-label="Send message"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span className="ml-2 hidden text-xs font-bold sm:inline">
                    Send
                  </span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
