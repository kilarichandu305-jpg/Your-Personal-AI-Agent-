"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Sparkles,
  CalendarDays,
  CheckCheck,
  Trash2,
  RefreshCw,
  Check,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/toast-provider";

interface NotificationRowItem {
  id: string;
  taskId: string | null;
  type: "overdue" | "upcoming" | "completed" | "daily_reminder" | "ai_plan";
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "overdue", label: "Overdue" },
  { id: "upcoming", label: "Upcoming" },
  { id: "daily_reminder", label: "Daily Reminders" },
  { id: "completed", label: "Completed" },
];

export default function NotificationsPage() {
  const { toast } = useToast();
  const [filter, setFilter] = useState("all");
  const [items, setItems] = useState<NotificationRowItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const loadNotifications = useCallback(
    async (typeFilter: string, showSpinner = true) => {
      if (showSpinner) setLoading(true);
      try {
        const res = await fetch(
          `/api/notifications?type=${typeFilter}&sync=true`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        setItems(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    fetch(`/api/notifications?type=${filter}&sync=true`, { cache: "no-store" })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setItems(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setSyncing(false);
        }
      });
    return () => {
      active = false;
    };
  }, [filter]);

  async function handleSync() {
    setSyncing(true);
    await loadNotifications(filter, false);
    window.dispatchEvent(new CustomEvent("taskpilot:notifications-changed"));
    toast({
      title: "Reminders refreshed",
      description: "Checked all pending & upcoming deadlines.",
      variant: "info",
    });
  }

  async function handleMarkAllRead() {
    const res = await fetch("/api/notifications", { method: "PATCH" });
    if (!res.ok) return;
    setItems((prev) =>
      filter === "unread" ? [] : prev.map((n) => ({ ...n, isRead: true }))
    );
    setUnreadCount(0);
    window.dispatchEvent(new CustomEvent("taskpilot:notifications-changed"));
    toast({ title: "All notifications marked read", variant: "success" });
  }

  async function toggleRead(item: NotificationRowItem) {
    const nextRead = !item.isRead;
    const res = await fetch(`/api/notifications/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isRead: nextRead }),
    });
    if (!res.ok) return;
    setItems((prev) =>
      filter === "unread" && nextRead
        ? prev.filter((n) => n.id !== item.id)
        : prev.map((n) => (n.id === item.id ? { ...n, isRead: nextRead } : n))
    );
    setUnreadCount((c) => Math.max(0, c + (nextRead ? -1 : 1)));
    window.dispatchEvent(new CustomEvent("taskpilot:notifications-changed"));
  }

  async function handleDelete(item: NotificationRowItem) {
    const res = await fetch(`/api/notifications/${item.id}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    setItems((prev) => prev.filter((n) => n.id !== item.id));
    if (!item.isRead) setUnreadCount((c) => Math.max(0, c - 1));
    window.dispatchEvent(new CustomEvent("taskpilot:notifications-changed"));
    toast({ title: "Notification dismissed", variant: "info" });
  }

  function getVisual(type: string) {
    switch (type) {
      case "overdue":
        return {
          icon: AlertTriangle,
          box: "border-rose-500/30 bg-rose-500/15 text-rose-300",
          label: "Overdue Alert",
        };
      case "upcoming":
        return {
          icon: Clock,
          box: "border-sky-400/30 bg-sky-500/15 text-sky-300",
          label: "Deadline Reminder",
        };
      case "completed":
        return {
          icon: CheckCircle2,
          box: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
          label: "Completed",
        };
      case "ai_plan":
        return {
          icon: Sparkles,
          box: "border-violet-400/30 bg-violet-500/15 text-violet-300",
          label: "AI Update",
        };
      default:
        return {
          icon: CalendarDays,
          box: "border-indigo-400/30 bg-indigo-500/15 text-indigo-300",
          label: "Daily Reminder",
        };
    }
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-white">
            Notifications &amp; Reminders
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            {unreadCount > 0
              ? `You have ${unreadCount} unread reminder${unreadCount === 1 ? "" : "s"}.`
              : "All caught up! Automatic deadline checks stay active."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="btn-glass inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
            Check Deadlines
          </button>
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-45"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All Read
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                "rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition",
                active
                  ? "border-blue-400/40 bg-gradient-to-r from-blue-600/30 to-violet-600/30 text-white"
                  : "border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-white"
              )}
            >
              {tab.label}
              {tab.id === "unread" && unreadCount > 0 && (
                <span className="ml-1.5 rounded-full bg-rose-500/80 px-1.5 py-0.5 text-[10px] text-white">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((k) => (
            <div
              key={k}
              className="h-24 animate-pulse rounded-2xl border border-white/[0.07] bg-white/[0.03]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-sky-300">
            <Bell className="h-6 w-6" />
          </div>
          <h3 className="mt-4 font-display text-lg font-bold text-white">
            No notifications here
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Deadlines within 48 hours, overdue alerts, daily briefings, and task
            completions will appear automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const vis = getVisual(item.type);
            const Icon = vis.icon;
            return (
              <div
                key={item.id}
                className={cn(
                  "glass-card flex flex-col justify-between gap-4 rounded-2xl p-4 transition sm:flex-row sm:items-center",
                  !item.isRead
                    ? "border-blue-400/30 bg-blue-500/[0.055]"
                    : "opacity-80"
                )}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={cn(
                      "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
                      vis.box
                    )}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                        {vis.label}
                      </span>
                      {!item.isRead && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                          New
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500">
                        {formatDistanceToNow(new Date(item.createdAt), {
                          addSuffix: true,
                        })}{" "}
                        · {format(new Date(item.createdAt), "MMM d, h:mm a")}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                      {item.message}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-2">
                  {(item.type === "overdue" || item.type === "upcoming") && (
                    <Link
                      href={`/tasks?status=${
                        item.type === "overdue" ? "overdue" : "pending"
                      }`}
                      className="btn-glass rounded-xl px-3 py-1.5 text-[11px] font-semibold text-sky-200"
                    >
                      View Tasks
                    </Link>
                  )}
                  {item.type === "daily_reminder" && (
                    <Link
                      href="/daily-planner"
                      className="btn-glass rounded-xl px-3 py-1.5 text-[11px] font-semibold text-violet-200"
                    >
                      Open Planner
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleRead(item)}
                    className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
                    title={item.isRead ? "Mark unread" : "Mark read"}
                    aria-label={item.isRead ? "Mark unread" : "Mark read"}
                  >
                    <Check
                      className={cn(
                        "h-4 w-4",
                        item.isRead ? "text-emerald-400" : "text-slate-400"
                      )}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                    title="Dismiss notification"
                    aria-label="Dismiss notification"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
