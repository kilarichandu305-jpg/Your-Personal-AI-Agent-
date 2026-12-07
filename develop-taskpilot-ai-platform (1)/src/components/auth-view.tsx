"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
  CheckCircle2,
  ArrowLeft,
  Play,
} from "lucide-react";
import { BrandLogo } from "./brand-logo";
import { useToast } from "./toast-provider";
import { cn } from "@/lib/utils";

interface AuthViewProps {
  mode: "login" | "signup";
}

export function AuthView({ mode }: AuthViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isSignup = mode === "signup";

  const [name, setName] = useState("");
  const [roleTitle, setRoleTitle] = useState("Student & Builder");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordStrength = (() => {
    if (!password) return { score: 0, label: "" };
    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    const labels = ["Too short", "Weak", "Fair", "Strong", "Excellent"];
    return { score, label: labels[score] };
  })();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isSignup && name.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (isSignup && password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (!isSignup && !password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const endpoint = isSignup ? "/api/auth/signup" : "/api/auth/login";
      const payload = isSignup
        ? { name: name.trim(), email: email.trim(), password, roleTitle: roleTitle.trim() }
        : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }

      toast({
        title: isSignup ? "Account created!" : "Welcome back!",
        description: `Signed in as ${data.user.name}.`,
        variant: "success",
      });
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not launch demo account.");
        return;
      }
      toast({
        title: "Demo Workspace Ready",
        description: "Signed in as Alex Rivera (alex@taskpilot.ai).",
        variant: "ai",
      });
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while launching demo workspace.");
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen bg-[#040711] text-slate-50">
      {/* Left Cosmic Brand Column (desktop) */}
      <div className="relative hidden w-[46%] flex-col justify-between overflow-hidden border-r border-white/[0.08] p-10 lg:flex xl:p-14">
        <div className="pointer-events-none absolute inset-0">
          <Image
            src="/images/hero-nebula.png"
            alt=""
            fill
            priority
            className="object-cover opacity-65"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040711] via-[#040711]/55 to-[#040711]/70" />
        </div>

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/">
            <BrandLogo size="lg" showTagline />
          </Link>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="animate-float-slow relative h-20 w-20 overflow-hidden rounded-2xl border border-white/20 bg-[#050814] shadow-2xl shadow-violet-900/60">
            <Image
              src="/images/ai-assistant-orb.png"
              alt="TaskPilot AI Orb"
              fill
              className="object-cover"
            />
          </div>
          <h2 className="font-display text-3xl leading-tight font-extrabold text-white xl:text-4xl">
            Your Personal AI Agent –{" "}
            <span className="text-gradient-electric">
              Plan Smart, Work Better.
            </span>
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Turn vague semester goals and complex builds into structured,
            prioritized tasks with intelligent daily schedules and live
            productivity charts.
          </p>

          <ul className="space-y-3 pt-2 text-sm text-slate-200">
            {[
              "AI Goal-to-Task decomposition with smart deadlines",
              "Time-blocked AI Daily Planner tailored to your hours",
              "Interactive TaskPilot AI Assistant linked to live tasks",
              "Real-time reminders & Recharts productivity analytics",
            ].map((point) => (
              <li key={point} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-sky-400" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 text-xs text-slate-400">
          Built with Next.js, PostgreSQL, Recharts &amp; OpenAI-Compatible AI
        </div>
      </div>

      {/* Right Auth Card Column */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
            <div className="lg:hidden">
              <BrandLogo size="sm" />
            </div>
          </div>

          <div className="glass-panel relative rounded-3xl border border-white/12 p-6 sm:p-8">
            <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/70 to-transparent" />

            <div className="mb-6">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
                {isSignup ? "Create your account" : "Welcome back"}
              </h1>
              <p className="mt-1.5 text-sm text-slate-400">
                {isSignup
                  ? "Start your personal AI productivity workspace in seconds."
                  : "Sign in to access your tasks, AI plans, and analytics."}
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs font-medium text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {isSignup && (
                <>
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="mb-1.5 block text-xs font-semibold text-slate-300"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Priya Sharma"
                      required
                      autoComplete="name"
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-role"
                      className="mb-1.5 block text-xs font-semibold text-slate-300"
                    >
                      Role / Focus{" "}
                      <span className="font-normal text-slate-500">(optional)</span>
                    </label>
                    <input
                      id="auth-role"
                      type="text"
                      value={roleTitle}
                      onChange={(e) => setRoleTitle(e.target.value)}
                      placeholder="e.g., CS Student, Software Engineer, Researcher"
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  required
                  autoComplete="email"
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      isSignup ? "Minimum 8 characters" : "Enter your password"
                    }
                    required
                    autoComplete={isSignup ? "new-password" : "current-password"}
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 pr-11 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                    aria-label={showPass ? "Hide password" : "Show password"}
                  >
                    {showPass ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {isSignup && password.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={cn(
                            "h-1 rounded-full transition-colors",
                            passwordStrength.score >= step
                              ? passwordStrength.score <= 1
                                ? "bg-rose-400"
                                : passwordStrength.score === 2
                                ? "bg-amber-400"
                                : "bg-emerald-400"
                              : "bg-white/10"
                          )}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Strength:{" "}
                      <span className="font-medium text-slate-200">
                        {passwordStrength.label}
                      </span>
                    </p>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || demoLoading}
                className="btn-electric mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                {loading
                  ? isSignup
                    ? "Creating account..."
                    : "Signing in..."
                  : isSignup
                  ? "Create Account"
                  : "Sign In"}
              </button>
            </form>

            {/* Instant Demo Account Section */}
            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] font-medium text-slate-500">
                OR EXPLORE INSTANTLY
              </span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={demoLoading || loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-400/35 bg-gradient-to-r from-blue-500/12 to-violet-500/18 px-4 py-2.5 text-xs font-semibold text-violet-100 transition hover:border-violet-400/60 hover:from-blue-500/20 hover:to-violet-500/28"
            >
              {demoLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current text-sky-300" />
              )}
              {demoLoading
                ? "Loading seeded demo..."
                : "One-Click Demo Workspace (Alex Rivera)"}
            </button>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <Sparkles className="h-3 w-3 text-violet-400" />
              <span className="font-mono text-[10px] text-slate-400">
                alex@taskpilot.ai / TaskPilot2026!
              </span>
            </div>

            <p className="mt-6 text-center text-xs text-slate-400">
              {isSignup ? "Already have an account?" : "New to TaskPilot AI?"}{" "}
              <Link
                href={isSignup ? "/login" : "/signup"}
                className="font-semibold text-sky-300 transition hover:text-sky-200"
              >
                {isSignup ? "Sign in" : "Create an account"}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
