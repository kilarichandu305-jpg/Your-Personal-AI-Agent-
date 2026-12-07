"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Sparkles,
  CheckSquare,
  Target,
  CalendarClock,
  MessageSquareText,
  BellRing,
  BarChart3,
  ShieldCheck,
  Database,
  Zap,
  Cpu,
  Check,
  X,
  Menu,
  Loader2,
  Mail,
  Play,
} from "lucide-react";

function SocialIcon({ kind }: { kind: "github" | "x" | "linkedin" }) {
  if (kind === "github") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
        <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
      </svg>
    );
  }
  if (kind === "x") {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M19 3a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h14m-.5 15.5v-5.3a3.26 3.26 0 00-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 011.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 001.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 00-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}
import { BrandLogo } from "./brand-logo";
import { LandingDashboardPreview } from "./landing-dashboard-preview";
import { useToast } from "./toast-provider";

interface LandingPageProps {
  isAuthenticated: boolean;
  userName?: string | null;
}

const FEATURES = [
  {
    icon: CheckSquare,
    title: "Smart Task Management",
    description:
      "Create, edit, categorize, prioritize (High / Medium / Low), search, and filter tasks with instant completion tracking saved persistently in PostgreSQL.",
    accent: "from-blue-500/25 to-sky-500/10 text-sky-300 border-sky-400/25",
  },
  {
    icon: Target,
    title: "AI Goal-to-Task Generator",
    description:
      "Describe any big objective — like preparing for semester exams in 15 days — and TaskPilot breaks it into phased tasks with deadlines and priorities you can add in one click.",
    accent: "from-violet-500/25 to-indigo-500/10 text-violet-300 border-violet-400/25",
  },
  {
    icon: CalendarClock,
    title: "AI Daily Planner",
    description:
      "Automatically analyzes pending tasks, overdue risks, estimated durations, and your preferred focus window to build a realistic time-blocked schedule.",
    accent: "from-indigo-500/25 to-blue-500/10 text-indigo-300 border-indigo-400/25",
  },
  {
    icon: MessageSquareText,
    title: "TaskPilot AI Assistant",
    description:
      "Chat with a context-aware AI agent connected directly to your real task inventory. Ask what to do next, generate study plans, or split projects into subtasks.",
    accent: "from-cyan-500/25 to-blue-500/10 text-cyan-300 border-cyan-400/25",
  },
  {
    icon: BellRing,
    title: "Notifications & Reminders",
    description:
      "Stay ahead of every submission with automatic overdue alerts, 48-hour upcoming deadline reminders, daily briefings, and task completion feedback.",
    accent: "from-rose-500/20 to-violet-500/10 text-rose-300 border-rose-400/25",
  },
  {
    icon: BarChart3,
    title: "Productivity Analytics",
    description:
      "Visualize daily completion streaks, weekly productivity trends, monthly totals, and completed vs. pending ratios with interactive Recharts graphs.",
    accent: "from-emerald-500/20 to-teal-500/10 text-emerald-300 border-emerald-400/25",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Capture Tasks or Big Goals",
    description:
      "Quick-add daily to-dos or type an ambitious multi-day goal in plain English with your target deadline and daily focus budget.",
  },
  {
    step: "02",
    title: "AI Decomposes & Prioritizes",
    description:
      "TaskPilot AI transforms ambiguous objectives into sequenced, bite-sized deliverables with suggested due dates and High/Medium/Low priorities.",
  },
  {
    step: "03",
    title: "Execute Your Daily Schedule",
    description:
      "Follow your time-blocked AI Daily Planner, chat with TaskPilot AI Assistant when priorities shift, and get timely deadline reminders.",
  },
  {
    step: "04",
    title: "Track Live Momentum",
    description:
      "Check off completed work to update productivity percentages, streaks, and interactive daily/weekly/monthly analytics in real time.",
  },
];

const WHY_CHOOSE = [
  {
    icon: Cpu,
    title: "Real AI Backend + Honest Demo Mode",
    description:
      "Connects server-side to any OpenAI-compatible API without exposing secrets. When no key is present, transparently runs a clearly labelled Demo Mode grounded in your real data.",
  },
  {
    icon: Database,
    title: "True Full-Stack Persistence",
    description:
      "Every task, generated goal roadmap, daily schedule, assistant thread, and notification is stored per-user inside PostgreSQL — refresh anytime without losing work.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Personal Workspaces",
    description:
      "Protected with bcrypt password hashing, signed HttpOnly JWT cookies, strict Zod validation, and complete per-user database isolation.",
  },
  {
    icon: Zap,
    title: "Built for Students & Builders",
    description:
      "Zero bloat or steep learning curves. Move from scattered exam deadlines and hackathon chaos to calm, measurable daily execution in under 60 seconds.",
  },
];

const COMPARISON_ROWS = [
  { feature: "Turns natural-language goals into dated tasks", traditional: false, pilot: true },
  { feature: "Builds time-blocked daily schedules automatically", traditional: false, pilot: true },
  { feature: "AI Assistant aware of your overdue & pending items", traditional: false, pilot: true },
  { feature: "Automatic deadline & overdue reminder engine", traditional: false, pilot: true },
  { feature: "Live daily, weekly & monthly productivity charts", traditional: false, pilot: true },
];

export function LandingPage({ isAuthenticated, userName }: LandingPageProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [launchingDemo, setLaunchingDemo] = useState(false);

  async function handleLaunchDemo() {
    setLaunchingDemo(true);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Demo launch failed",
          description: data.error || "Please try again.",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Welcome to Demo Workspace!",
        description: "Signed in as Alex Rivera with sample tasks & AI plans.",
        variant: "ai",
      });
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast({
        title: "Network error",
        description: "Could not launch demo workspace.",
        variant: "error",
      });
    } finally {
      setLaunchingDemo(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#040711] text-slate-50">
      {/* Sticky Glassmorphism Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#040711]/75 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="transition hover:opacity-90">
            <BrandLogo size="md" />
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-white">
              How It Works
            </a>
            <a href="#why-choose" className="transition hover:text-white">
              Why TaskPilot AI
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="btn-electric inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Open Dashboard{userName ? ` · ${userName.split(" ")[0]}` : ""}
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="btn-glass rounded-xl px-4 py-2 text-sm font-semibold"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  className="btn-electric inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenu((p) => !p)}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-200 md:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Nav Dropdown */}
        {mobileMenu && (
          <div className="border-t border-white/[0.08] bg-[#060b1c]/95 px-4 py-4 backdrop-blur-2xl md:hidden">
            <div className="flex flex-col space-y-3 text-sm font-medium text-slate-200">
              <a
                href="#features"
                onClick={() => setMobileMenu(false)}
                className="rounded-lg px-2 py-1.5 hover:bg-white/5"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenu(false)}
                className="rounded-lg px-2 py-1.5 hover:bg-white/5"
              >
                How It Works
              </a>
              <a
                href="#why-choose"
                onClick={() => setMobileMenu(false)}
                className="rounded-lg px-2 py-1.5 hover:bg-white/5"
              >
                Why TaskPilot AI
              </a>
              <div className="flex flex-col gap-2 pt-2">
                {isAuthenticated ? (
                  <Link
                    href="/dashboard"
                    className="btn-electric flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
                  >
                    Open Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="btn-glass flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold"
                    >
                      Login
                    </Link>
                    <Link
                      href="/signup"
                      className="btn-electric flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
                    >
                      Get Started Free
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* HERO SECTION */}
      <section className="relative overflow-hidden pt-14 pb-20 sm:pt-20 sm:pb-28">
        {/* Ambient cosmic generated nebula backdrop */}
        <div className="pointer-events-none absolute inset-0 -z-20">
          <Image
            src="/images/hero-nebula.png"
            alt=""
            fill
            priority
            className="object-cover object-center opacity-50 mix-blend-screen"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#040711]/55 via-[#040711]/70 to-[#040711]" />
        </div>
        <div className="bg-cosmic-grid pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_75%_60%_at_50%_20%,#000_40%,transparent_100%)]" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1.5 text-xs font-semibold text-sky-200 shadow-sm shadow-blue-950/50 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-violet-300" />
              <span>Agentic AI Productivity &amp; Automation Platform</span>
            </div>

            <h1 className="animate-fade-up mt-6 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.75rem] lg:leading-[1.08]">
              Your Personal AI Agent –{" "}
              <span className="text-gradient-electric">
                Plan Smart, Work Better.
              </span>
            </h1>

            <p className="animate-fade-up mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              TaskPilot AI helps you organize tasks, conquer deadlines, convert
              ambitious goals into actionable daily roadmaps, and boost
              productivity with an intelligent AI planner, chat assistant, and
              real-time analytics.
            </p>

            {/* Hero CTA Row */}
            <div className="animate-fade-up mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
              <Link
                href={isAuthenticated ? "/dashboard" : "/signup"}
                className="btn-electric inline-flex w-full items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-bold sm:w-auto"
              >
                {isAuthenticated ? "Go to My Dashboard" : "Get Started"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="btn-glass inline-flex w-full items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-semibold sm:w-auto"
              >
                Explore Features
              </a>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={handleLaunchDemo}
                  disabled={launchingDemo}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-400/35 bg-violet-500/12 px-5 py-3.5 text-sm font-semibold text-violet-200 transition hover:border-violet-400/60 hover:bg-violet-500/20 hover:text-white sm:w-auto"
                >
                  {launchingDemo ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                  {launchingDemo ? "Opening Demo..." : "Try Live Demo"}
                </button>
              )}
            </div>

            {/* Subtle Proof / Highlights */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Persistent PostgreSQL storage
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-sky-400" />
                OpenAI-compatible AI engine
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-violet-400" />
                Interactive Recharts analytics
              </span>
            </div>
          </div>

          {/* Interactive Animated AI Dashboard Preview */}
          <LandingDashboardPreview />
        </div>
      </section>

      {/* TECH STACK STRIP */}
      <section className="border-y border-white/[0.06] bg-white/[0.015] py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-4 text-xs font-semibold tracking-wider text-slate-400 uppercase sm:px-6">
          <span>Powered by</span>
          <span className="text-slate-200">Next.js &amp; React</span>
          <span className="text-slate-600">•</span>
          <span className="text-slate-200">Tailwind Glass UI</span>
          <span className="text-slate-600">•</span>
          <span className="text-slate-200">PostgreSQL + Drizzle ORM</span>
          <span className="text-slate-600">•</span>
          <span className="text-slate-200">OpenAI API Compatible</span>
          <span className="text-slate-600">•</span>
          <span className="text-slate-200">Recharts</span>
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section id="features" className="scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-200">
              Core Capabilities
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Everything you need to stay effortlessly ahead
            </h2>
            <p className="mt-3 text-base text-slate-400">
              Six tightly integrated AI and productivity tools crafted to move
              you from idea to finished milestone.
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="glass-card glass-card-hover group relative overflow-hidden rounded-3xl p-6"
                >
                  <div className="pointer-events-none absolute -top-16 -right-16 h-36 w-36 rounded-full bg-gradient-to-br from-blue-500/10 to-violet-500/10 blur-2xl transition duration-500 group-hover:scale-150" />
                  <div
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl border bg-gradient-to-br ${feat.accent}`}
                  >
                    <Icon className="h-5.5 w-5.5" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-white">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS SECTION */}
      <section
        id="how-it-works"
        className="relative scroll-mt-20 border-y border-white/[0.06] bg-gradient-to-b from-[#060b1c]/60 via-[#0a0f26]/50 to-[#040711] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-200">
              Workflow
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              How TaskPilot AI works in 4 simple steps
            </h2>
            <p className="mt-3 text-base text-slate-400">
              An intelligent feedback loop that turns fuzzy ambition into calm,
              scheduled daily execution.
            </p>
          </div>

          <div className="relative mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {/* Connecting gradient line on desktop */}
            <div className="pointer-events-none absolute top-11 right-16 left-16 hidden h-px bg-gradient-to-r from-sky-500/40 via-violet-500/50 to-blue-500/40 lg:block" />

            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="glass-card glass-card-hover relative flex flex-col rounded-3xl p-6"
              >
                <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl border border-blue-400/35 bg-gradient-to-br from-blue-600/30 to-violet-600/30 font-mono text-sm font-bold text-white shadow-lg shadow-blue-950/60">
                  {item.step}
                </div>
                <h3 className="font-display text-base font-bold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE TASKPILOT AI */}
      <section id="why-choose" className="scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Left Showcase Visual + Comparison */}
            <div className="space-y-6 lg:col-span-5">
              <div className="glass-card relative overflow-hidden rounded-3xl p-6">
                <div className="flex items-center gap-5">
                  <div className="animate-float-slow relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#050814] shadow-xl shadow-violet-900/40">
                    <Image
                      src="/images/ai-assistant-orb.png"
                      alt="TaskPilot AI Autonomous Agent Orb"
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Always Context-Aware
                    </span>
                    <h3 className="mt-2 font-display text-xl font-bold text-white">
                      Beyond static checklists
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      Traditional apps wait for you to organize them. TaskPilot
                      AI thinks alongside you.
                    </p>
                  </div>
                </div>
              </div>

              <div className="glass-card overflow-hidden rounded-3xl">
                <div className="grid grid-cols-12 border-b border-white/[0.08] bg-white/[0.03] px-5 py-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  <span className="col-span-7">Capability</span>
                  <span className="col-span-2 text-center">Basic</span>
                  <span className="col-span-3 text-center text-sky-300">
                    TaskPilot
                  </span>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {COMPARISON_ROWS.map((row) => (
                    <div
                      key={row.feature}
                      className="grid grid-cols-12 items-center px-5 py-3 text-xs"
                    >
                      <span className="col-span-7 pr-2 text-slate-200">
                        {row.feature}
                      </span>
                      <span className="col-span-2 flex justify-center">
                        <X className="h-4 w-4 text-slate-600" />
                      </span>
                      <span className="col-span-3 flex justify-center">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Pillars */}
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/25 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-sky-200">
                Why Choose TaskPilot AI
              </span>
              <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                Engineered for real reliability, clarity, and speed
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-400">
                Designed from the ground up as a commercial-grade AI SaaS
                workspace — transparent about AI execution, secure with user
                data, and delightful on every screen size.
              </p>

              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {WHY_CHOOSE.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="glass-card rounded-2xl p-5"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-sky-300">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-4 font-display text-sm font-bold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                        {item.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="pb-20 sm:pb-28">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[32px] border border-white/15 bg-gradient-to-br from-blue-600/25 via-indigo-900/45 to-violet-700/30 p-8 text-center shadow-2xl shadow-indigo-950/60 backdrop-blur-2xl sm:p-14">
            <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/70 to-transparent" />
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Ready to plan smart and work better?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-200/90 sm:text-base">
              Launch your personal TaskPilot AI workspace in seconds, or jump
              straight into our pre-populated demo account to experience every
              AI feature right now.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href={isAuthenticated ? "/dashboard" : "/signup"}
                className="btn-electric inline-flex w-full items-center justify-center gap-2 rounded-2xl px-8 py-3.5 text-sm font-bold sm:w-auto"
              >
                {isAuthenticated ? "Open Dashboard" : "Create Free Account"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={handleLaunchDemo}
                  disabled={launchingDemo}
                  className="btn-glass inline-flex w-full items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-semibold sm:w-auto"
                >
                  {launchingDemo ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-violet-300" />
                  )}
                  Launch Instant Demo
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/[0.08] bg-[#03060f] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <BrandLogo size="md" showTagline />
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
                Your Personal AI Agent – Plan Smart, Work Better. Crafted for
                students, developers, and ambitious thinkers who turn goals into
                shipped outcomes.
              </p>
              <a
                href="mailto:hello@taskpilot.ai"
                className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-sky-300 transition hover:text-sky-200"
              >
                <Mail className="h-3.5 w-3.5" />
                hello@taskpilot.ai
              </a>
            </div>

            <div className="md:col-span-3">
              <p className="text-xs font-semibold tracking-wider text-white uppercase">
                Platform
              </p>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-400">
                <li>
                  <a href="#features" className="transition hover:text-white">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="transition hover:text-white">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#why-choose" className="transition hover:text-white">
                    Why TaskPilot AI
                  </a>
                </li>
                <li>
                  <Link href="/dashboard" className="transition hover:text-white">
                    AI Dashboard
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="text-xs font-semibold tracking-wider text-white uppercase">
                Account
              </p>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-400">
                <li>
                  <Link href="/signup" className="transition hover:text-white">
                    Sign Up
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="transition hover:text-white">
                    Login
                  </Link>
                </li>
                <li>
                  <Link
                    href="/goal-generator"
                    className="transition hover:text-white"
                  >
                    Goal Generator
                  </Link>
                </li>
                <li>
                  <Link href="/analytics" className="transition hover:text-white">
                    Analytics
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="text-xs font-semibold tracking-wider text-white uppercase">
                Connect
              </p>
              <div className="mt-3 flex items-center gap-2.5">
                {(
                  [
                    { label: "GitHub", href: "https://github.com", kind: "github" },
                    { label: "Twitter / X", href: "https://x.com", kind: "x" },
                    { label: "LinkedIn", href: "https://linkedin.com", kind: "linkedin" },
                  ] as const
                ).map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={social.label}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 transition hover:border-blue-400/40 hover:bg-white/10 hover:text-white"
                  >
                    <SocialIcon kind={social.kind} />
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/[0.07] pt-6 text-xs text-slate-500 sm:flex-row">
            <p>© {new Date().getFullYear()} TaskPilot AI. All rights reserved.</p>
            <p>Agentic AI &amp; Automation Productivity Suite</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
