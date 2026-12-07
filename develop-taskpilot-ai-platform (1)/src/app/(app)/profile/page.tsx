"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Save,
  Loader2,
  Shield,
  Cpu,
  LogOut,
  Clock,
  Target,
  User as UserIcon,
  KeyRound,
} from "lucide-react";
import { format } from "date-fns";
import type { SafeUser } from "@/lib/auth";
import type { AiStatusInfo } from "@/lib/ai";
import { getInitials } from "@/lib/utils";
import { AiModeBadge } from "@/components/ai-mode-badge";
import { useToast } from "@/components/toast-provider";

export default function ProfilePage() {
  const router = useRouter();
  const { toast } = useToast();

  const [user, setUser] = useState<SafeUser | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatusInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [dailyGoal, setDailyGoal] = useState(5);
  const [workStartHour, setWorkStartHour] = useState(9);
  const [workEndHour, setWorkEndHour] = useState(21);
  const [focusMinutes, setFocusMinutes] = useState(50);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPass, setSavingPass] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
          setName(data.user.name);
          setRoleTitle(data.user.roleTitle);
          setDailyGoal(data.user.dailyGoal);
          setWorkStartHour(data.user.workStartHour);
          setWorkEndHour(data.user.workEndHour);
          setFocusMinutes(data.user.focusMinutes);
        }
        if (data.aiStatus) setAiStatus(data.aiStatus);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast({ title: "Name must be at least 2 characters", variant: "error" });
      return;
    }
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          roleTitle: roleTitle.trim(),
          dailyGoal: Number(dailyGoal),
          workStartHour: Number(workStartHour),
          workEndHour: Number(workEndHour),
          focusMinutes: Number(focusMinutes),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Save failed",
          description: data.error || "Please check your inputs.",
          variant: "error",
        });
        return;
      }
      setUser(data.user);
      window.dispatchEvent(
        new CustomEvent("taskpilot:user-updated", { detail: data.user })
      );
      toast({
        title: "Profile updated!",
        description: "Your preferences will guide future AI daily plans.",
        variant: "success",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPassError(null);
    if (newPassword.length < 8) {
      setPassError("New password must be at least 8 characters.");
      return;
    }
    setSavingPass(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPassError(data.error || "Could not update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      toast({
        title: "Password updated",
        description: "Your account password has been changed securely.",
        variant: "success",
      });
    } finally {
      setSavingPass(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast({ title: "Signed out", variant: "info" });
    router.push("/login");
    router.refresh();
  }

  if (loading || !user) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-3xl bg-white/[0.04]" />
        <div className="h-80 animate-pulse rounded-3xl bg-white/[0.04]" />
      </div>
    );
  }

  const isDemoAccount = user.email === "alex@taskpilot.ai";

  return (
    <div className="animate-fade-up mx-auto max-w-4xl space-y-6">
      {/* Header Identity Card */}
      <div className="glass-panel flex flex-col items-start justify-between gap-5 rounded-3xl p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          {user.avatarUrl ? (
            <div className="relative h-16 w-16 overflow-hidden rounded-2xl border border-white/20 shadow-lg">
              <Image
                src={user.avatarUrl}
                alt={user.name}
                fill
                className="object-cover"
              />
            </div>
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 font-display text-xl font-bold text-white shadow-lg">
              {getInitials(user.name)}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-extrabold text-white">
                {user.name}
              </h2>
              {isDemoAccount && (
                <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
                  Demo Account
                </span>
              )}
            </div>
            <p className="text-sm text-slate-300">{user.email}</p>
            <p className="mt-0.5 text-xs text-slate-400">
              {user.roleTitle} · Joined{" "}
              {format(new Date(user.createdAt), "MMMM d, yyyy")}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/12 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      {/* Profile & Planning Preferences Form */}
      <form
        onSubmit={handleSaveProfile}
        className="glass-card space-y-5 rounded-3xl p-6"
      >
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-4">
          <UserIcon className="h-4.5 w-4.5 text-sky-400" />
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Profile &amp; AI Planner Preferences
            </h3>
            <p className="text-xs text-slate-400">
              Used to personalize greetings, daily progress goals, and AI Daily
              Planner hours.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Role / Focus Title
            </label>
            <input
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Target className="h-3.5 w-3.5 text-violet-400" />
              Daily Task Goal
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Clock className="h-3.5 w-3.5 text-sky-400" />
              Focus Block (min)
            </label>
            <input
              type="number"
              min={15}
              max={120}
              step={5}
              value={focusMinutes}
              onChange={(e) => setFocusMinutes(Number(e.target.value))}
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Day Starts (24h)
            </label>
            <select
              value={workStartHour}
              onChange={(e) => setWorkStartHour(Number(e.target.value))}
              className="glass-input w-full rounded-xl px-3 py-2.5 text-sm"
            >
              {Array.from({ length: 12 }, (_, i) => i + 5).map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Day Ends (24h)
            </label>
            <select
              value={workEndHour}
              onChange={(e) => setWorkEndHour(Number(e.target.value))}
              className="glass-input w-full rounded-xl px-3 py-2.5 text-sm"
            >
              {Array.from({ length: 11 }, (_, i) => i + 13).map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={savingProfile}
            className="btn-electric inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold"
          >
            {savingProfile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {savingProfile ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      </form>

      {/* Bottom Split: AI Integration Status + Security */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* AI Backend Transparency Card */}
        <div className="glass-card space-y-4 rounded-3xl p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4.5 w-4.5 text-violet-400" />
              <h3 className="font-display text-base font-bold text-white">
                AI Engine Status
              </h3>
            </div>
            {aiStatus && (
              <AiModeBadge
                mode={aiStatus.mode}
                model={aiStatus.model}
                compact
              />
            )}
          </div>

          <p className="text-xs leading-relaxed text-slate-300">
            {aiStatus?.configured
              ? `Connected server-side to ${aiStatus.provider} using model "${aiStatus.model}". All Goal-to-Task, Daily Planner, and Assistant calls are powered by live LLM completions without exposing API keys in the browser.`
              : "No external AI API key is currently set on the server. TaskPilot AI is transparently running in clearly labelled Demo Mode using deterministic planning grounded in your real PostgreSQL tasks."}
          </p>

          <div className="rounded-2xl border border-white/[0.08] bg-black/30 p-3.5 font-mono text-[11px] leading-relaxed text-slate-300">
            <p className="text-slate-500"># Server-only environment variables</p>
            <p className="text-sky-300">OPENAI_API_KEY=sk-...</p>
            <p className="text-violet-300">
              OPENAI_BASE_URL=https://api.openai.com/v1
            </p>
            <p className="text-emerald-300">OPENAI_MODEL=gpt-4o-mini</p>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
            Also supports Groq &amp; OpenRouter keys securely server-side.
          </p>
        </div>

        {/* Password Change Card */}
        <form
          onSubmit={handleChangePassword}
          className="glass-card space-y-4 rounded-3xl p-6"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4.5 w-4.5 text-sky-400" />
            <h3 className="font-display text-base font-bold text-white">
              Security &amp; Password
            </h3>
          </div>

          {isDemoAccount && (
            <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              Password changes are locked on the shared demo account. Create a
              personal account to manage your own password.
            </div>
          )}

          {passError && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
              {passError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Current Password
            </label>
            <input
              type="password"
              disabled={isDemoAccount}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm disabled:opacity-50"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              New Password
            </label>
            <input
              type="password"
              disabled={isDemoAccount}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm disabled:opacity-50"
            />
          </div>

          <button
            type="submit"
            disabled={isDemoAccount || savingPass || !currentPassword || !newPassword}
            className="btn-glass inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-45"
          >
            {savingPass && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
