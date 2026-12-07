import { addDays, differenceInCalendarDays, format, startOfDay } from "date-fns";
import { z } from "zod";
import crypto from "crypto";
import type {
  DailyPlanBlock,
  GeneratedTaskItem,
  TaskRow,
} from "@/db/schema";
import type { SafeUser } from "./auth";
import { isTaskDueToday, isTaskOverdue } from "./utils";

export interface AiStatusInfo {
  configured: boolean;
  mode: "live" | "demo";
  provider: string;
  model: string;
  label: string;
}

export interface AiResult<T> {
  mode: "live" | "demo";
  provider: string;
  model: string;
  notice?: string;
  data: T;
}

interface ResolvedAiConfig {
  apiKey: string | null;
  baseUrl: string;
  model: string;
  provider: string;
}

function resolveAiConfig(): ResolvedAiConfig {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey && openAiKey.length > 8 && !openAiKey.includes("your-api-key")) {
    return {
      apiKey: openAiKey,
      baseUrl: (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
        /\/+$/,
        ""
      ),
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      provider: process.env.OPENAI_BASE_URL ? "OpenAI-Compatible API" : "OpenAI API",
    };
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey && groqKey.length > 8) {
    return {
      apiKey: groqKey,
      baseUrl: "https://api.groq.com/openai/v1",
      model: process.env.OPENAI_MODEL?.trim() || "llama-3.3-70b-versatile",
      provider: "Groq API",
    };
  }

  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (openRouterKey && openRouterKey.length > 8) {
    return {
      apiKey: openRouterKey,
      baseUrl: "https://openrouter.ai/api/v1",
      model: process.env.OPENAI_MODEL?.trim() || "openai/gpt-4o-mini",
      provider: "OpenRouter API",
    };
  }

  return {
    apiKey: null,
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    provider: "Demo Mode (Local Smart Planner)",
  };
}

export function getAiConfigStatus(): AiStatusInfo {
  const cfg = resolveAiConfig();
  if (cfg.apiKey) {
    return {
      configured: true,
      mode: "live",
      provider: cfg.provider,
      model: cfg.model,
      label: `Live AI · ${cfg.model}`,
    };
  }
  return {
    configured: false,
    mode: "demo",
    provider: "Demo Mode",
    model: "deterministic-planner-v1",
    label: "Demo Mode · Set OPENAI_API_KEY for live LLM",
  };
}

async function callChatCompletion(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  options: { jsonMode?: boolean; temperature?: number; maxTokens?: number } = {}
): Promise<{ content: string; cfg: ResolvedAiConfig }> {
  const cfg = resolveAiConfig();
  if (!cfg.apiKey) {
    throw new Error("NO_API_KEY");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const body: Record<string, unknown> = {
      model: cfg.model,
      messages,
      temperature: options.temperature ?? 0.5,
      max_tokens: options.maxTokens ?? 1800,
    };
    if (options.jsonMode) {
      body.response_format = { type: "json_object" };
    }

    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`AI API HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error("Empty completion response from AI provider.");
    }
    return { content, cfg };
  } finally {
    clearTimeout(timeout);
  }
}

function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Could not parse structured JSON from AI response.");
  }
}

// ============================================================
// 1. AI GOAL-TO-TASK GENERATOR
// ============================================================

export interface GoalPlanOutput {
  summary: string;
  timeframeDays: number;
  strategyTips: string[];
  tasks: GeneratedTaskItem[];
}

const goalPlanZod = z.object({
  summary: z.string().min(5),
  strategyTips: z.array(z.string()).min(1).max(6).default([]),
  tasks: z
    .array(
      z.object({
        title: z.string().min(2),
        description: z.string().default(""),
        priority: z.enum(["high", "medium", "low"]).default("medium"),
        category: z.string().default("General"),
        dayOffset: z.number().int().min(0).max(365).default(1),
        estimatedMinutes: z.number().int().min(10).max(480).default(60),
        phase: z.string().optional(),
      })
    )
    .min(3)
    .max(15),
});

function detectDaysFromPrompt(prompt: string, fallbackDays: number): number {
  const dayMatch = prompt.match(/\b(\d{1,3})\s*(?:days?|d)\b/i);
  if (dayMatch) {
    const n = Number(dayMatch[1]);
    if (n >= 1 && n <= 180) return n;
  }
  const weekMatch = prompt.match(/\b(\d{1,2})\s*(?:weeks?|wks?)\b/i);
  if (weekMatch) {
    const n = Number(weekMatch[1]) * 7;
    if (n >= 3 && n <= 180) return n;
  }
  const monthMatch = prompt.match(/\b(\d{1,2})\s*(?:months?|mos?)\b/i);
  if (monthMatch) {
    const n = Number(monthMatch[1]) * 30;
    if (n >= 14 && n <= 180) return n;
  }
  const hourMatch = prompt.match(/\b(\d{1,2})\s*(?:hours?|hrs?)\b/i);
  if (hourMatch) {
    return Math.max(1, Math.ceil(Number(hourMatch[1]) / 24));
  }
  return Math.max(1, Math.min(180, fallbackDays));
}

function cleanGoalSubject(prompt: string): string {
  return prompt
    .replace(
      /^(i want to|i need to|help me|please|can you|my goal is to|prepare for|build|create|learn|complete|finish)\s+/i,
      ""
    )
    .replace(/\s+in\s+\d+\s*(days?|weeks?|months?|hours?)\.?!*$/i, "")
    .replace(/[.!?]+$/, "")
    .trim()
    .slice(0, 72) || "your target goal";
}

function buildDemoGoalPlan(
  goalPrompt: string,
  requestedDays: number,
  focusHoursPerDay: number
): GoalPlanOutput {
  const totalDays = detectDaysFromPrompt(goalPrompt, requestedDays);
  const lower = goalPrompt.toLowerCase();
  const subject = cleanGoalSubject(goalPrompt);
  const baseDate = startOfDay(new Date());
  const scaleDay = (fraction: number) =>
    Math.max(1, Math.min(totalDays, Math.round(totalDays * fraction)));

  type TemplateTask = {
    title: string;
    description: string;
    priority: "high" | "medium" | "low";
    category: string;
    fraction: number;
    estimatedMinutes: number;
    phase: string;
  };

  let templates: TemplateTask[] = [];
  let summary = "";
  let strategyTips: string[] = [];

  if (
    /(exam|semester|midterm|final|test|study|syllabus|quiz|certification|gate|gre|ielts|course)/.test(
      lower
    )
  ) {
    summary = `Structured ${totalDays}-day exam preparation plan for "${subject}" averaging ~${focusHoursPerDay}h/day across syllabus triage, concept mastery, timed practice papers, and active-recall revision.`;
    strategyTips = [
      `Follow 50-minute focus blocks with 10-minute screen-free breaks to maximize memory retention across ${totalDays} days.`,
      "Attack high-weightage and weak topics during your peak morning energy window first.",
      "Maintain an Error Log notebook for every missed practice question — review only that log in the final 48 hours.",
    ];
    templates = [
      {
        title: `Audit syllabus & weightage for ${subject}`,
        description:
          "Collect official syllabus, lecture slides, and 3 past papers. Rank modules into Tier A (high marks), Tier B, and Tier C.",
        priority: "high",
        category: "Study",
        fraction: 0.07,
        estimatedMinutes: 60,
        phase: "Phase 1 · Audit & Blueprint",
      },
      {
        title: "Build topic-by-topic study tracker & formula baseline",
        description:
          "Map out exact chapters per day, flag weakest prerequisites, and gather all textbooks & problem sheets in one folder.",
        priority: "medium",
        category: "Study",
        fraction: 0.14,
        estimatedMinutes: 45,
        phase: "Phase 1 · Audit & Blueprint",
      },
      {
        title: "Deep study sprint: Tier A high-weightage Unit 1 & 2",
        description:
          "Read core concepts actively, write concise Cornell summary notes, and work through solved examples without peeking.",
        priority: "high",
        category: "Study",
        fraction: 0.27,
        estimatedMinutes: Math.min(150, focusHoursPerDay * 35),
        phase: "Phase 2 · Core Mastery",
      },
      {
        title: "Deep study sprint: Tier A high-weightage Unit 3 & 4",
        description:
          "Focus on derivations, diagrams, and core theorems. Convert tricky facts into active-recall flashcards.",
        priority: "high",
        category: "Study",
        fraction: 0.42,
        estimatedMinutes: Math.min(150, focusHoursPerDay * 35),
        phase: "Phase 2 · Core Mastery",
      },
      {
        title: "Cover Tier B supporting chapters & case studies",
        description:
          "Complete remaining syllabus breadth using summary outlines and targeted numerical exercises.",
        priority: "medium",
        category: "Study",
        fraction: 0.56,
        estimatedMinutes: 90,
        phase: "Phase 2 · Core Mastery",
      },
      {
        title: "Compile master cheat-sheet & key definitions deck",
        description:
          "Condense equations, acronyms, proofs, and comparative tables into 2–4 clean high-density review sheets.",
        priority: "medium",
        category: "Study",
        fraction: 0.67,
        estimatedMinutes: 75,
        phase: "Phase 3 · Active Synthesis",
      },
      {
        title: "Timed full-length past paper / mock exam #1",
        description:
          "Simulate real exam timing with zero notes. Grade strictly afterward and log every conceptual or careless mistake.",
        priority: "high",
        category: "Study",
        fraction: 0.78,
        estimatedMinutes: 120,
        phase: "Phase 3 · Active Synthesis",
      },
      {
        title: "Patch weak topics from Mock #1 error log",
        description:
          "Re-solve missed questions from scratch and drill 10–15 targeted problems on lowest-scoring modules.",
        priority: "high",
        category: "Study",
        fraction: 0.87,
        estimatedMinutes: 90,
        phase: "Phase 4 · Polish & Recall",
      },
      {
        title: "Final active-recall review & exam-day readiness check",
        description:
          "Rapid flashcard walkthrough of high-yield formulas, pack exam supplies, and prioritize 8 hours of sleep.",
        priority: "low",
        category: "Health",
        fraction: 0.98,
        estimatedMinutes: 45,
        phase: "Phase 4 · Polish & Recall",
      },
    ];
  } else if (
    /(hackathon|app|website|project|mvp|saas|software|code|build|api|startup|launch|product|portfolio)/.test(
      lower
    )
  ) {
    summary = `Execution-focused ${totalDays}-day build roadmap for "${subject}" balancing rapid architecture, vertical-slice MVP delivery, QA hardening, and pitch demo polish (~${focusHoursPerDay}h/day).`;
    strategyTips = [
      "Lock core MVP scope on Day 1 — resist adding extra features until one end-to-end user flow works cleanly.",
      "Deploy an early working preview halfway through so integration bugs never ambush you right before deadline.",
      "Rehearse your live demo script twice with realistic seed data and a backup screen recording.",
    ];
    templates = [
      {
        title: `Define MVP scope, user flow & architecture for ${subject}`,
        description:
          "Write a concise 1-page spec outlining core persona, must-have features, data schema, and API contracts.",
        priority: "high",
        category: "Project",
        fraction: 0.08,
        estimatedMinutes: 60,
        phase: "Phase 1 · Architecture & UX",
      },
      {
        title: "Design wireframes, visual tokens & database schema",
        description:
          "Map key screens, typography, component hierarchy, and create relational database tables with migrations.",
        priority: "high",
        category: "Project",
        fraction: 0.2,
        estimatedMinutes: 90,
        phase: "Phase 1 · Architecture & UX",
      },
      {
        title: "Implement authentication & core backend API routes",
        description:
          "Build validated CRUD endpoints, secure session handling, and error responses tested with sample payloads.",
        priority: "high",
        category: "Project",
        fraction: 0.36,
        estimatedMinutes: 120,
        phase: "Phase 2 · Core Engineering",
      },
      {
        title: "Build primary interactive frontend workspace & views",
        description:
          "Connect responsive React UI components to live backend APIs with optimistic loading & empty states.",
        priority: "high",
        category: "Project",
        fraction: 0.54,
        estimatedMinutes: 140,
        phase: "Phase 2 · Core Engineering",
      },
      {
        title: "Integrate AI / standout signature feature & edge cases",
        description:
          "Wire intelligent automation, real-time analytics, input validation, and graceful fallback handling.",
        priority: "medium",
        category: "Project",
        fraction: 0.7,
        estimatedMinutes: 110,
        phase: "Phase 3 · Intelligence & Polish",
      },
      {
        title: "End-to-end QA testing, mobile responsiveness & seed data",
        description:
          "Test every button, form, refresh persistence, tablet/mobile breakpoints, and populate realistic showcase data.",
        priority: "high",
        category: "Project",
        fraction: 0.84,
        estimatedMinutes: 75,
        phase: "Phase 3 · Intelligence & Polish",
      },
      {
        title: "Prepare README, production deploy & pitch deck",
        description:
          "Verify clean production build, document setup/env variables, record a 2-minute demo video, and sharpen slides.",
        priority: "medium",
        category: "Work",
        fraction: 0.97,
        estimatedMinutes: 60,
        phase: "Phase 4 · Launch & Demo",
      },
    ];
  } else if (
    /(interview|job|internship|resume|career|leetcode|dsa|placement|coding test)/.test(
      lower
    )
  ) {
    summary = `Targeted ${totalDays}-day career & interview sprint for "${subject}" covering resume optimization, DSA problem patterns, system design fundamentals, and mock interviews.`;
    strategyTips = [
      "Think aloud on every coding problem — interviewers evaluate structured reasoning as heavily as syntax.",
      "Re-solve problems you failed after 72 hours without checking the editorial.",
      "Prepare 6 versatile STAR behavioral stories that map cleanly to leadership, conflict, and failure questions.",
    ];
    templates = [
      {
        title: "Tailor resume, GitHub highlights & LinkedIn headline",
        description:
          "Quantify project impacts using action verbs and metrics; check ATS readability and pinned repositories.",
        priority: "high",
        category: "Work",
        fraction: 0.1,
        estimatedMinutes: 75,
        phase: "Phase 1 · Positioning",
      },
      {
        title: "Drill Arrays, Hash Maps, Two Pointers & Sliding Window",
        description:
          "Solve 6–8 curated medium problems and document time/space complexity tradeoffs.",
        priority: "high",
        category: "Study",
        fraction: 0.25,
        estimatedMinutes: 95,
        phase: "Phase 2 · Technical Core",
      },
      {
        title: "Master Trees, Graphs, BFS/DFS & Recursion patterns",
        description:
          "Implement clean iterative/recursive templates and solve 6 representative graph traversal problems.",
        priority: "high",
        category: "Study",
        fraction: 0.42,
        estimatedMinutes: 110,
        phase: "Phase 2 · Technical Core",
      },
      {
        title: "Dynamic Programming & Greedy pattern sprint",
        description:
          "Practice state transitions from memoization to tabulation on 5 classic interview problems.",
        priority: "medium",
        category: "Study",
        fraction: 0.58,
        estimatedMinutes: 100,
        phase: "Phase 2 · Technical Core",
      },
      {
        title: "Review System Design & API scaling fundamentals",
        description:
          "Sketch caching, database indexing, load balancing, queues, and rate-limiting architecture diagrams.",
        priority: "medium",
        category: "Research",
        fraction: 0.72,
        estimatedMinutes: 80,
        phase: "Phase 3 · Systems & Stories",
      },
      {
        title: "Draft 6 STAR behavioral stories & project deep-dives",
        description:
          "Prepare crisp 90-second explanations of toughest bugs, trade-offs, and teamwork moments.",
        priority: "medium",
        category: "Work",
        fraction: 0.84,
        estimatedMinutes: 60,
        phase: "Phase 3 · Systems & Stories",
      },
      {
        title: "Complete 2 timed mock interviews & debrief",
        description:
          "Simulate 45-minute technical + behavioral rounds under time pressure and review communication clarity.",
        priority: "high",
        category: "Work",
        fraction: 0.96,
        estimatedMinutes: 90,
        phase: "Phase 4 · Simulation",
      },
    ];
  } else if (
    /(fitness|workout|run|marathon|weight|gym|health|diet|sleep|habit|wellness|yoga)/.test(
      lower
    )
  ) {
    summary = `Progressive ${totalDays}-day health & fitness blueprint for "${subject}" designed to build sustainable momentum safely without overtraining.`;
    strategyTips = [
      "Consistency beats intensity — never miss two planned sessions in a row.",
      "Anchor workouts to the same daily cue (e.g., right after morning coffee or before evening shower).",
      "Track hydration, protein intake, and 7.5+ hours of sleep alongside training volume.",
    ];
    templates = [
      {
        title: `Record baseline metrics & schedule setup for ${subject}`,
        description:
          "Define realistic target benchmarks, lay out gear, and lock recurring training slots in your calendar.",
        priority: "high",
        category: "Health",
        fraction: 0.08,
        estimatedMinutes: 35,
        phase: "Phase 1 · Baseline",
      },
      {
        title: "Plan weekly high-protein meals & hydration routine",
        description:
          "Prep simple balanced groceries and set a daily water target to fuel steady recovery.",
        priority: "medium",
        category: "Health",
        fraction: 0.18,
        estimatedMinutes: 50,
        phase: "Phase 1 · Baseline",
      },
      {
        title: "Foundation training week: form & aerobic base",
        description:
          "Complete structured low-to-moderate intensity workouts emphasizing mobility and proper technique.",
        priority: "high",
        category: "Health",
        fraction: 0.35,
        estimatedMinutes: 55,
        phase: "Phase 2 · Consistency Base",
      },
      {
        title: "Midpoint progress check-in & mobility reset",
        description:
          "Assess energy levels, soreness, and sleep quality; adjust volume by 5–10% if recovering strongly.",
        priority: "medium",
        category: "Health",
        fraction: 0.52,
        estimatedMinutes: 40,
        phase: "Phase 2 · Consistency Base",
      },
      {
        title: "Progressive overload block: peak conditioning sessions",
        description:
          "Step up tempo intervals or resistance weight smoothly while protecting rest days.",
        priority: "high",
        category: "Health",
        fraction: 0.72,
        estimatedMinutes: 60,
        phase: "Phase 3 · Progression",
      },
      {
        title: "Active recovery, stretching & deep sleep focus",
        description:
          "Prioritize foam rolling, walking, and early digital wind-down to lock in adaptation.",
        priority: "low",
        category: "Health",
        fraction: 0.86,
        estimatedMinutes: 35,
        phase: "Phase 4 · Peak & Sustain",
      },
      {
        title: "Benchmark test & next-cycle goal reflection",
        description:
          "Compare performance against Day 1 baseline and define your maintenance routine moving forward.",
        priority: "medium",
        category: "Personal",
        fraction: 0.98,
        estimatedMinutes: 45,
        phase: "Phase 4 · Peak & Sustain",
      },
    ];
  } else if (
    /(thesis|research|paper|essay|book|write|report|blog|dissertation|presentation)/.test(
      lower
    )
  ) {
    summary = `Structured ${totalDays}-day research & writing workflow for "${subject}" moving smoothly from source synthesis to crisp outline, first draft, revision, and final delivery.`;
    strategyTips = [
      "Separate drafting from editing — produce an imperfect first draft fast before polishing sentences.",
      "Cite sources as you write to eliminate stressful formatting cleanup on deadline day.",
      "Read key sections aloud during final review to catch clunky phrasing immediately.",
    ];
    templates = [
      {
        title: `Clarify thesis question & submission rubric for ${subject}`,
        description:
          "Confirm required word count, formatting standard, core arguments, and target audience expectations.",
        priority: "high",
        category: "Research",
        fraction: 0.08,
        estimatedMinutes: 45,
        phase: "Phase 1 · Scoping",
      },
      {
        title: "Gather & annotate primary sources / literature notes",
        description:
          "Curate 8–12 authoritative references and highlight key evidence, stats, and counterarguments.",
        priority: "high",
        category: "Research",
        fraction: 0.26,
        estimatedMinutes: 95,
        phase: "Phase 1 · Scoping",
      },
      {
        title: "Create detailed section-by-section structured outline",
        description:
          "Map topic sentences, evidence bullets, diagrams, and transition hooks before full prose writing.",
        priority: "high",
        category: "Research",
        fraction: 0.42,
        estimatedMinutes: 60,
        phase: "Phase 2 · Outline & Draft",
      },
      {
        title: "Write core body sections first draft",
        description:
          "Draft central arguments and findings rapidly during uninterrupted focus blocks.",
        priority: "high",
        category: "Study",
        fraction: 0.62,
        estimatedMinutes: 120,
        phase: "Phase 2 · Outline & Draft",
      },
      {
        title: "Draft introduction, abstract & impactful conclusion",
        description:
          "Frame motivation clearly, synthesize key takeaways, and tighten narrative arc.",
        priority: "medium",
        category: "Study",
        fraction: 0.76,
        estimatedMinutes: 70,
        phase: "Phase 3 · Synthesis",
      },
      {
        title: "Structural revision, peer feedback & fact-checking",
        description:
          "Verify data accuracy, strengthen weak transitions, and trim repetitive paragraphs.",
        priority: "high",
        category: "Research",
        fraction: 0.88,
        estimatedMinutes: 65,
        phase: "Phase 4 · Polish & Submit",
      },
      {
        title: "Proofread formatting, citations & final export",
        description:
          "Run grammar check, verify bibliography styling, export final PDF, and submit with buffer time.",
        priority: "medium",
        category: "Work",
        fraction: 0.98,
        estimatedMinutes: 45,
        phase: "Phase 4 · Polish & Submit",
      },
    ];
  } else {
    summary = `Actionable ${totalDays}-day step-by-step execution plan for "${subject}" organized into clear discovery, core execution, review, and completion milestones (~${focusHoursPerDay}h/day).`;
    strategyTips = [
      "Protect one non-negotiable deep-work block daily before checking messages or social feeds.",
      "Break any intimidating task taking over 90 minutes into a concrete 20-minute starter step.",
      "Review progress every 3 days inside TaskPilot Analytics to stay ahead of schedule.",
    ];
    templates = [
      {
        title: `Clarify success criteria & scope for ${subject}`,
        description:
          "Write down exact deliverables, deadline constraints, key resources needed, and potential blockers.",
        priority: "high",
        category: "Personal",
        fraction: 0.08,
        estimatedMinutes: 45,
        phase: "Phase 1 · Discovery & Setup",
      },
      {
        title: `Gather essential tools, references & templates`,
        description:
          "Organize workspace links, notes, checklists, and materials so execution has zero friction.",
        priority: "medium",
        category: "General",
        fraction: 0.2,
        estimatedMinutes: 40,
        phase: "Phase 1 · Discovery & Setup",
      },
      {
        title: `Execute Milestone 1: Foundation work for ${subject}`,
        description:
          "Tackle the highest-leverage foundational slice first to generate strong early momentum.",
        priority: "high",
        category: "Project",
        fraction: 0.36,
        estimatedMinutes: 90,
        phase: "Phase 2 · Core Execution",
      },
      {
        title: `Execute Milestone 2: Core build & momentum sprint`,
        description:
          "Complete the primary body of work in focused deep-work sessions, documenting progress along the way.",
        priority: "high",
        category: "Project",
        fraction: 0.54,
        estimatedMinutes: 100,
        phase: "Phase 2 · Core Execution",
      },
      {
        title: "Mid-point review, bottleneck audit & schedule rebalance",
        description:
          "Evaluate what's working, trim low-value tasks, and refine remaining milestones to protect the deadline.",
        priority: "medium",
        category: "General",
        fraction: 0.68,
        estimatedMinutes: 35,
        phase: "Phase 3 · Refine & Test",
      },
      {
        title: `Execute Milestone 3: Polish details for ${subject}`,
        description:
          "Resolve remaining edge cases, run quality checks, and incorporate feedback from a peer or mentor.",
        priority: "high",
        category: "Project",
        fraction: 0.84,
        estimatedMinutes: 75,
        phase: "Phase 3 · Refine & Test",
      },
      {
        title: "Final verification, wrap-up & outcome review",
        description:
          "Confirm every goal requirement is met, finalize deliverables, and archive lessons learned.",
        priority: "medium",
        category: "Personal",
        fraction: 0.97,
        estimatedMinutes: 45,
        phase: "Phase 4 · Completion",
      },
    ];
  }

  const tasks: GeneratedTaskItem[] = templates.map((t, idx) => {
    const dayOffset = scaleDay(t.fraction);
    return {
      id: `gen-${crypto.randomBytes(4).toString("hex")}-${idx + 1}`,
      title: t.title,
      description: t.description,
      priority: t.priority,
      category: t.category,
      dayOffset,
      dueDate: format(addDays(baseDate, dayOffset), "yyyy-MM-dd"),
      estimatedMinutes: t.estimatedMinutes,
      phase: t.phase,
      selected: true,
      addedToDashboard: false,
    };
  });

  return {
    summary,
    timeframeDays: totalDays,
    strategyTips,
    tasks,
  };
}

export async function generateGoalToTasks(params: {
  goalPrompt: string;
  timeframeDays: number;
  focusHoursPerDay: number;
  existingTaskTitles: string[];
}): Promise<AiResult<GoalPlanOutput>> {
  const effectiveDays = detectDaysFromPrompt(
    params.goalPrompt,
    params.timeframeDays
  );
  const today = format(new Date(), "yyyy-MM-dd");

  const cfg = resolveAiConfig();
  if (!cfg.apiKey) {
    return {
      mode: "demo",
      provider: "Demo Mode",
      model: "deterministic-planner-v1",
      notice:
        "Demo Mode active — no OPENAI_API_KEY configured on the server. Generated using TaskPilot's structured smart planning engine.",
      data: buildDemoGoalPlan(
        params.goalPrompt,
        effectiveDays,
        params.focusHoursPerDay
      ),
    };
  }

  try {
    const systemPrompt = `You are TaskPilot AI, an expert productivity strategist and personal AI agent.
Break the user's goal into a crisp, realistic, actionable task roadmap spanning ${effectiveDays} days starting from ${today}.
Return ONLY valid JSON matching this exact structure:
{
  "summary": "2-sentence concise plan overview",
  "strategyTips": ["tip 1", "tip 2", "tip 3"],
  "tasks": [
    {
      "title": "Actionable task title (max 85 chars)",
      "description": "Specific concrete execution steps (1-2 sentences)",
      "priority": "high" | "medium" | "low",
      "category": "Study" | "Project" | "Work" | "Personal" | "Health" | "Research" | "General",
      "dayOffset": 1,
      "estimatedMinutes": 60,
      "phase": "Phase 1 · Short Phase Name"
    }
  ]
}
Generate 7 to 10 progressive tasks with dayOffset evenly spread between 1 and ${effectiveDays}. Match realistic durations to ~${params.focusHoursPerDay} focus hours/day.`;

    const userMsg = `Goal: "${params.goalPrompt}"
Timeframe: ${effectiveDays} days
Daily Focus Budget: ${params.focusHoursPerDay} hours/day
Existing pending tasks (avoid exact duplicates): ${
      params.existingTaskTitles.slice(0, 10).join("; ") || "None"
    }`;

    const { content, cfg: usedCfg } = await callChatCompletion(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMsg },
      ],
      { jsonMode: true, temperature: 0.55, maxTokens: 1800 }
    );

    const parsed = goalPlanZod.parse(extractJsonObject(content));
    const baseDate = startOfDay(new Date());

    const tasks: GeneratedTaskItem[] = parsed.tasks.map((item, idx) => {
      const clampedOffset = Math.max(0, Math.min(effectiveDays, item.dayOffset));
      return {
        id: `ai-${crypto.randomBytes(4).toString("hex")}-${idx + 1}`,
        title: item.title.slice(0, 120),
        description: item.description.slice(0, 400),
        priority: item.priority,
        category: item.category || "General",
        dayOffset: clampedOffset,
        dueDate: format(addDays(baseDate, clampedOffset), "yyyy-MM-dd"),
        estimatedMinutes: item.estimatedMinutes,
        phase: item.phase || `Phase ${Math.min(4, Math.floor(idx / 2) + 1)}`,
        selected: true,
        addedToDashboard: false,
      };
    });

    tasks.sort((a, b) => a.dayOffset - b.dayOffset);

    return {
      mode: "live",
      provider: usedCfg.provider,
      model: usedCfg.model,
      data: {
        summary: parsed.summary,
        timeframeDays: effectiveDays,
        strategyTips:
          parsed.strategyTips.length > 0
            ? parsed.strategyTips
            : [
                "Complete high-priority deep-work blocks before checking email or chat.",
                "Review progress every evening inside your Daily Planner.",
              ],
        tasks,
      },
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Unknown AI error";
    return {
      mode: "demo",
      provider: "Demo Mode (Fallback)",
      model: "deterministic-planner-v1",
      notice: `Live AI API request unavailable (${reason.slice(
        0,
        100
      )}). Showing clearly labelled Demo Mode plan instead.`,
      data: buildDemoGoalPlan(
        params.goalPrompt,
        effectiveDays,
        params.focusHoursPerDay
      ),
    };
  }
}

// ============================================================
// 2. AI DAILY PLANNER
// ============================================================

export interface DailyPlanOutput {
  summary: string;
  focusTip: string;
  energyPeak: string;
  blocks: DailyPlanBlock[];
}

const dailyPlanZod = z.object({
  summary: z.string().min(5),
  focusTip: z.string().min(5),
  energyPeak: z.string().default("Morning Deep Focus"),
  blocks: z
    .array(
      z.object({
        startTime: z.string(),
        endTime: z.string(),
        title: z.string(),
        description: z.string().default(""),
        type: z
          .enum(["deep_work", "quick_win", "review", "break", "admin"])
          .default("deep_work"),
        priority: z.enum(["high", "medium", "low"]).default("medium"),
        category: z.string().default("General"),
        taskId: z.string().nullable().optional(),
        reason: z.string().default("Prioritized based on deadline and impact."),
        durationMinutes: z.number().int().min(10).max(240).default(45),
      })
    )
    .min(2)
    .max(14),
});

function formatMinutesAsClock(totalMins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, totalMins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function scoreTaskUrgency(task: TaskRow): number {
  let score = 0;
  if (task.priority === "high") score += 45;
  else if (task.priority === "medium") score += 25;
  else score += 10;

  if (task.dueDate) {
    const diff = differenceInCalendarDays(
      startOfDay(new Date(task.dueDate)),
      startOfDay(new Date())
    );
    if (diff < 0) score += 65 + Math.min(25, Math.abs(diff) * 5); // Overdue
    else if (diff === 0) score += 50; // Due today
    else if (diff === 1) score += 32; // Tomorrow
    else if (diff <= 3) score += 20;
    else if (diff <= 7) score += 10;
  }
  return score;
}

function buildDemoDailyPlan(
  pendingTasks: TaskRow[],
  user: SafeUser,
  focusNote: string
): DailyPlanOutput {
  const startHour = Math.max(5, Math.min(14, user.workStartHour || 9));
  const endHour = Math.max(startHour + 4, Math.min(23, user.workEndHour || 21));
  const endMinuteLimit = endHour * 60 - 20;

  const ranked = [...pendingTasks].sort(
    (a, b) => scoreTaskUrgency(b) - scoreTaskUrgency(a)
  );
  const overdueCount = pendingTasks.filter((t) =>
    isTaskOverdue(t.dueDate, t.status)
  ).length;
  const dueTodayCount = pendingTasks.filter((t) =>
    isTaskDueToday(t.dueDate)
  ).length;

  const blocks: DailyPlanBlock[] = [];
  let cursor = startHour * 60;

  if (ranked.length === 0) {
    blocks.push(
      {
        id: "dp-1",
        startTime: formatMinutesAsClock(cursor),
        endTime: formatMinutesAsClock(cursor + 30),
        title: "Strategic Goal Setting & Inbox Triage",
        description:
          "You have zero pending tasks! Capture upcoming deadlines or launch the AI Goal-to-Task Generator to map your next milestone.",
        type: "review",
        priority: "medium",
        category: "General",
        taskId: null,
        reason: "Clean slate opportunity for proactive planning.",
        durationMinutes: 30,
      },
      {
        id: "dp-2",
        startTime: formatMinutesAsClock(cursor + 45),
        endTime: formatMinutesAsClock(cursor + 105),
        title: "Skill Building / Deep Learning Block",
        description:
          "Invest 60 distraction-free minutes into reading, coding practice, or long-term research.",
        type: "deep_work",
        priority: "medium",
        category: "Study",
        taskId: null,
        reason: "High-leverage investment while deadlines are clear.",
        durationMinutes: 60,
      },
      {
        id: "dp-3",
        startTime: formatMinutesAsClock(cursor + 120),
        endTime: formatMinutesAsClock(cursor + 165),
        title: "Movement, Walk & Mental Recharge",
        description: "Step outside and recharge energy for the rest of the day.",
        type: "break",
        priority: "low",
        category: "Health",
        taskId: null,
        reason: "Sustains cognitive sharpness and long-term consistency.",
        durationMinutes: 45,
      }
    );

    return {
      summary:
        "All current tasks are complete! Here is a proactive growth & maintenance rhythm to stay ahead.",
      focusTip:
        "Use the AI Goal-to-Task Generator whenever a new exam, deadline, or project appears so it lands straight into tomorrow's plan.",
      energyPeak: `${formatMinutesAsClock(startHour * 60)} – ${formatMinutesAsClock(
        (startHour + 2) * 60
      )} Morning Clarity`,
      blocks,
    };
  }

  const chosen = ranked.slice(0, 6);
  let insertedLunch = false;

  for (let i = 0; i < chosen.length; i++) {
    const task = chosen[i];

    // Insert midday lunch/recharge around 12:30-13:30
    if (!insertedLunch && cursor >= 12 * 60 + 15 && cursor < 14 * 60) {
      blocks.push({
        id: `dp-lunch`,
        startTime: formatMinutesAsClock(cursor),
        endTime: formatMinutesAsClock(cursor + 50),
        title: "Lunch & Screen-Free Recharge",
        description:
          "Refuel with a balanced meal and short walk to avoid the afternoon energy slump.",
        type: "break",
        priority: "low",
        category: "Health",
        taskId: null,
        reason: "Restores executive function for afternoon focus sprints.",
        durationMinutes: 50,
      });
      cursor += 60;
      insertedLunch = true;
    }

    const duration = Math.max(
      25,
      Math.min(110, task.estimatedMinutes || user.focusMinutes || 50)
    );
    if (cursor + duration > endMinuteLimit) break;

    const overdue = isTaskOverdue(task.dueDate, task.status);
    const today = isTaskDueToday(task.dueDate);

    let reason = "Balanced into your workload by priority and available capacity.";
    if (overdue) {
      reason = `Overdue ${task.priority}-priority item — scheduled early to clear deadline risk.`;
    } else if (today && task.priority === "high") {
      reason = "High-priority task due today — matched to high cognitive energy.";
    } else if (today) {
      reason = "Due today — slotted cleanly so you finish on time.";
    } else if (task.priority === "high") {
      reason = "High-impact upcoming task — making proactive progress reduces crunch.";
    } else if (duration <= 35) {
      reason = "Fast quick-win momentum builder between heavier sessions.";
    }

    const blockType: DailyPlanBlock["type"] =
      task.category === "Health"
        ? "break"
        : duration <= 35 && task.priority !== "high"
        ? "quick_win"
        : "deep_work";

    blocks.push({
      id: `dp-${i + 1}`,
      startTime: formatMinutesAsClock(cursor),
      endTime: formatMinutesAsClock(cursor + duration),
      title: task.title,
      description:
        task.description ||
        `Focus cleanly on this ${task.category.toLowerCase()} deliverable with notifications muted.`,
      type: blockType,
      priority: (task.priority as "high" | "medium" | "low") || "medium",
      category: task.category,
      taskId: task.id,
      reason,
      durationMinutes: duration,
    });

    cursor += duration;

    // Add a short recovery break after long blocks
    if (i < chosen.length - 1 && duration >= 45 && cursor + 20 < endMinuteLimit) {
      const breakLen = 15;
      blocks.push({
        id: `dp-brk-${i + 1}`,
        startTime: formatMinutesAsClock(cursor),
        endTime: formatMinutesAsClock(cursor + breakLen),
        title: "Short Recovery Break",
        description: "Hydrate, stretch shoulders, look 20ft away to rest eyes.",
        type: "break",
        priority: "low",
        category: "Health",
        taskId: null,
        reason: `Protects focus quality after a ${duration}m sprint.`,
        durationMinutes: breakLen,
      });
      cursor += breakLen + 5;
    } else {
      cursor += 15;
    }
  }

  // Closing reflection block
  const reviewStart = Math.min(endMinuteLimit, Math.max(cursor + 15, (endHour - 1) * 60));
  blocks.push({
    id: "dp-review",
    startTime: formatMinutesAsClock(reviewStart),
    endTime: formatMinutesAsClock(reviewStart + 20),
    title: "Evening Shutdown & Tomorrow's Top 3",
    description:
      "Check off finished tasks in TaskPilot AI, adjust any shifting deadlines, and confirm tomorrow's #1 priority.",
    type: "review",
    priority: "low",
    category: "General",
    taskId: null,
    reason: "Closes open cognitive loops for better rest and fast morning starts.",
    durationMinutes: 20,
  });

  const noteSnippet = focusNote.trim()
    ? ` Adapted around your note: "${focusNote.trim().slice(0, 80)}".`
    : "";

  const topTitle = chosen[0]?.title ?? "your priority task";

  return {
    summary: `Analyzed ${pendingTasks.length} pending task${
      pendingTasks.length === 1 ? "" : "s"
    } (${overdueCount} overdue, ${dueTodayCount} due today). Scheduled your top ${
      blocks.filter((b) => b.taskId).length
    } priorities with structured ${user.focusMinutes}m focus pacing and recharge breaks.${noteSnippet}`,
    focusTip: `Start decisively with "${topTitle}" before checking messages. Completing your #1 weighted task early raises daily completion odds dramatically.`,
    energyPeak: `${formatMinutesAsClock(startHour * 60)} – ${formatMinutesAsClock(
      Math.min(endHour, startHour + 3) * 60
    )} Peak Deep Work`,
    blocks,
  };
}

export async function generateDailySchedule(params: {
  pendingTasks: TaskRow[];
  user: SafeUser;
  planDate: string;
  focusNote: string;
}): Promise<AiResult<DailyPlanOutput>> {
  const cfg = resolveAiConfig();
  if (!cfg.apiKey) {
    return {
      mode: "demo",
      provider: "Demo Mode",
      model: "deterministic-planner-v1",
      notice:
        "Demo Mode active — no OPENAI_API_KEY configured. Schedule built by scoring your real pending tasks by deadline urgency & priority.",
      data: buildDemoDailyPlan(
        params.pendingTasks,
        params.user,
        params.focusNote
      ),
    };
  }

  try {
    const compactTasks = params.pendingTasks.slice(0, 18).map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      category: t.category,
      dueDate: t.dueDate ? format(new Date(t.dueDate), "yyyy-MM-dd") : "none",
      overdue: isTaskOverdue(t.dueDate, t.status),
      estimatedMinutes: t.estimatedMinutes,
    }));

    const validIds = new Set(compactTasks.map((t) => t.id));

    const systemPrompt = `You are TaskPilot AI Daily Planner. Analyze the user's real pending tasks and build an optimal time-blocked schedule for ${params.planDate} between ${String(
      params.user.workStartHour
    ).padStart(2, "0")}:00 and ${String(params.user.workEndHour).padStart(
      2,
      "0"
    )}:00.
Prioritize overdue & high-priority tasks due soon during morning peak energy, weave in short breaks, lunch, and a closing review.
Return ONLY valid JSON:
{
  "summary": "2-sentence overview of today's plan",
  "focusTip": "1 concrete, tailored coaching tip referencing the user's actual tasks",
  "energyPeak": "e.g. 09:00 – 11:30 Morning Deep Focus",
  "blocks": [
    {
      "startTime": "09:00",
      "endTime": "10:00",
      "title": "Task or block title",
      "description": "Actionable instructions",
      "type": "deep_work" | "quick_win" | "review" | "break" | "admin",
      "priority": "high" | "medium" | "low",
      "category": "Study" | "Project" | "Work" | "Personal" | "Health" | "Research" | "General",
      "taskId": "exact UUID from input task list or null for breaks/reviews",
      "reason": "Why placed at this slot",
      "durationMinutes": 60
    }
  ]
}`;

    const userMsg = `User: ${params.user.name} (${params.user.roleTitle})
Preferred focus duration: ${params.user.focusMinutes} min
User note / constraints for today: ${params.focusNote || "None"}
Pending Tasks: ${JSON.stringify(compactTasks)}`;

    const { content, cfg: usedCfg } = await callChatCompletion(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMsg },
      ],
      { jsonMode: true, temperature: 0.4, maxTokens: 1800 }
    );

    const parsed = dailyPlanZod.parse(extractJsonObject(content));
    const blocks: DailyPlanBlock[] = parsed.blocks.map((b, i) => ({
      id: `ai-dp-${crypto.randomBytes(3).toString("hex")}-${i + 1}`,
      startTime: b.startTime,
      endTime: b.endTime,
      title: b.title,
      description: b.description,
      type: b.type,
      priority: b.priority,
      category: b.category,
      taskId: b.taskId && validIds.has(b.taskId) ? b.taskId : null,
      reason: b.reason,
      durationMinutes: b.durationMinutes,
    }));

    return {
      mode: "live",
      provider: usedCfg.provider,
      model: usedCfg.model,
      data: {
        summary: parsed.summary,
        focusTip: parsed.focusTip,
        energyPeak: parsed.energyPeak,
        blocks,
      },
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Unknown error";
    return {
      mode: "demo",
      provider: "Demo Mode (Fallback)",
      model: "deterministic-planner-v1",
      notice: `Live AI API request unavailable (${reason.slice(
        0,
        100
      )}). Showing clearly labelled Demo Mode schedule built from your real tasks.`,
      data: buildDemoDailyPlan(
        params.pendingTasks,
        params.user,
        params.focusNote
      ),
    };
  }
}

// ============================================================
// 3. TASKPILOT AI CHAT ASSISTANT
// ============================================================

export interface ChatReplyOutput {
  reply: string;
  suggestedTasks: GeneratedTaskItem[] | null;
}

const chatZod = z.object({
  reply: z.string().min(2),
  suggestedTasks: z
    .array(
      z.object({
        title: z.string().min(2),
        description: z.string().default(""),
        priority: z.enum(["high", "medium", "low"]).default("medium"),
        category: z.string().default("General"),
        dayOffset: z.number().int().min(0).max(90).default(1),
        estimatedMinutes: z.number().int().min(10).max(240).default(45),
      })
    )
    .max(5)
    .nullable()
    .optional(),
});

function buildDemoChatReply(
  message: string,
  allTasks: TaskRow[],
  user: SafeUser
): ChatReplyOutput {
  const lower = message.toLowerCase();
  const pending = allTasks.filter((t) => t.status === "pending");
  const completed = allTasks.filter((t) => t.status === "completed");
  const overdue = pending.filter((t) => isTaskOverdue(t.dueDate, t.status));
  const dueToday = pending.filter((t) => isTaskDueToday(t.dueDate));
  const highPri = pending.filter((t) => t.priority === "high");
  const ranked = [...pending].sort(
    (a, b) => scoreTaskUrgency(b) - scoreTaskUrgency(a)
  );
  const total = allTasks.length;
  const prodPct = total > 0 ? Math.round((completed.length / total) * 100) : 0;
  const baseDate = startOfDay(new Date());

  const makeSuggested = (
    items: Array<{
      title: string;
      description: string;
      priority: "high" | "medium" | "low";
      category: string;
      dayOffset: number;
      estimatedMinutes: number;
    }>
  ): GeneratedTaskItem[] =>
    items.map((it, idx) => ({
      id: `chat-${crypto.randomBytes(3).toString("hex")}-${idx + 1}`,
      ...it,
      dueDate: format(addDays(baseDate, it.dayOffset), "yyyy-MM-dd"),
      selected: true,
      addedToDashboard: false,
    }));

  // Intent 1: What should I do today?
  if (/(what should i do|today|right now|next task|start with|plan my day)/.test(lower)) {
    if (ranked.length === 0) {
      return {
        reply: `You're completely caught up, **${user.name.split(" ")[0]}**! All **${completed.length}** tasks in your workspace are marked completed.\n\nHere are two smart ways to use your free window:\n- **Plan ahead:** Head to **AI Goal Generator** to break down an upcoming exam, hackathon, or project.\n- **Deep skill block:** Add a proactive 45-minute learning session below.`,
        suggestedTasks: makeSuggested([
          {
            title: "Plan next week's top 3 milestone goals",
            description: "Identify upcoming exams, work deadlines, and personal projects.",
            priority: "medium",
            category: "Personal",
            dayOffset: 0,
            estimatedMinutes: 25,
          },
          {
            title: "45-min focused skill-building sprint",
            description: "Invest uninterrupted time on a core technical or academic skill.",
            priority: "low",
            category: "Study",
            dayOffset: 1,
            estimatedMinutes: 45,
          },
        ]),
      };
    }

    const top3 = ranked.slice(0, 3);
    const listText = top3
      .map((t, i) => {
        const tag = isTaskOverdue(t.dueDate, t.status)
          ? "OVERDUE"
          : isTaskDueToday(t.dueDate)
          ? "DUE TODAY"
          : t.dueDate
          ? `Due ${format(new Date(t.dueDate), "MMM d")}`
          : "Flexible";
        return `${i + 1}. **${t.title}** — \`${t.priority.toUpperCase()}\` · *${tag}* (~${t.estimatedMinutes}m, ${t.category})`;
      })
      .join("\n");

    const totalTopMins = top3.reduce((acc, t) => acc + t.estimatedMinutes, 0);

    return {
      reply: `Based on your live task list (**${overdue.length} overdue**, **${dueToday.length} due today**, **${pending.length} pending**), here is your optimal execution order for today:\n\n${listText}\n\n**Recommended strategy:**\n- Block **~${Math.round(totalTopMins / 60 * 10) / 10} hours** total using ${user.focusMinutes}-minute focus sprints.\n- Knock out **${top3[0].title}** first to relieve the heaviest deadline pressure immediately.\n- Open **AI Daily Planner** from the sidebar to slot these cleanly between breaks.`,
      suggestedTasks: null,
    };
  }

  // Intent 2: Which task is most important?
  if (/(most important|top priority|urgent|critical|focus on first|highest priority)/.test(lower)) {
    const top = ranked[0];
    if (!top) {
      return {
        reply: `You currently have **0 pending tasks**, so nothing urgent is pulling at you right now! Add a new task or generate a goal plan whenever you're ready.`,
        suggestedTasks: null,
      };
    }
    const runnerUp = ranked[1];
    const reason = isTaskOverdue(top.dueDate, top.status)
      ? `it is already **overdue** (was due ${format(new Date(top.dueDate!), "MMM d")}) and marked **${top.priority.toUpperCase()}** priority`
      : isTaskDueToday(top.dueDate)
      ? `it is **due today** and carries **${top.priority.toUpperCase()}** priority`
      : `it ranks highest across priority weight (**${top.priority.toUpperCase()}**) and deadline proximity`;

    return {
      reply: `Your single most important task right now is:\n\n### ${top.title}\n- **Why #1:** ${reason}.\n- **Category:** ${top.category} · **Estimated Effort:** ~${top.estimatedMinutes} min\n${top.description ? `- **Notes:** ${top.description}\n` : ""}\n**Recommended micro-start:** Set a timer for just **15 minutes**, silence notifications, and complete the first concrete milestone.${
        runnerUp
          ? `\n\nOnce finished, transition directly into **${runnerUp.title}** (~${runnerUp.estimatedMinutes}m).`
          : ""
      }`,
      suggestedTasks: null,
    };
  }

  // Intent 3: Study plan
  if (/(study plan|exam|revision|semester|learn|syllabus|course)/.test(lower)) {
    const studyTasks = pending.filter((t) =>
      ["Study", "Research"].includes(t.category)
    );
    const existingNote =
      studyTasks.length > 0
        ? `I also spotted **${studyTasks.length} existing study/research task${
            studyTasks.length > 1 ? "s" : ""
          }** in your workspace (starting with **${studyTasks[0].title}**).`
        : "You can add the suggested study sprints below directly to your dashboard in one click.";

    return {
      reply: `Here is a high-retention **Study Plan** built around active recall & spaced repetition (${existingNote}):\n\n- **Block 1 · Morning (50m):** Hardest conceptual or numerical topic while focus is sharpest.\n- **Break (10m):** Hydrate & stretch away from screens.\n- **Block 2 · Late Morning (50m):** Problem-solving drills without looking at solution notes.\n- **Block 3 · Afternoon (45m):** Condense weak concepts into concise summary cards & formula sheets.\n- **Evening Check (20m):** Rapid self-quiz on everything learned today + flag error-log items for 72h review.\n\n*Want a full multi-day calendar breakdown? Try the **AI Goal Generator** tab with your exact exam subject and day count!*`,
      suggestedTasks: makeSuggested([
        {
          title: "Active recall sprint: map high-weightage exam topics",
          description: "List top scoring units and highlight 3 weakest subtopics for immediate focus.",
          priority: "high",
          category: "Study",
          dayOffset: 0,
          estimatedMinutes: 50,
        },
        {
          title: "Timed practice problem set (no notes)",
          description: "Complete 10 targeted problems under exam timing and log every error.",
          priority: "high",
          category: "Study",
          dayOffset: 1,
          estimatedMinutes: 60,
        },
        {
          title: "Build 2-page master revision & formula sheet",
          description: "Distill core theorems, definitions, and diagrams for rapid pre-exam review.",
          priority: "medium",
          category: "Study",
          dayOffset: 2,
          estimatedMinutes: 45,
        },
      ]),
    };
  }

  // Intent 4: Manage deadlines / overdue
  if (/(deadline|overdue|behind|catch up|late|crunch|overwhelm)/.test(lower)) {
    const overdueList =
      overdue.length > 0
        ? overdue
            .slice(0, 4)
            .map(
              (t) =>
                `- **${t.title}** (was due ${format(
                  new Date(t.dueDate!),
                  "MMM d"
                )} · ${t.priority.toUpperCase()} · ~${t.estimatedMinutes}m)`
            )
            .join("\n")
        : "- None! Zero overdue tasks right now.";

    const upcomingSoon = pending
      .filter((t) => {
        if (!t.dueDate || isTaskOverdue(t.dueDate, t.status)) return false;
        const d = differenceInCalendarDays(
          startOfDay(new Date(t.dueDate)),
          startOfDay(new Date())
        );
        return d >= 0 && d <= 3;
      })
      .slice(0, 4);

    const soonList =
      upcomingSoon.length > 0
        ? upcomingSoon
            .map(
              (t) =>
                `- **${t.title}** (${
                  isTaskDueToday(t.dueDate)
                    ? "Today"
                    : format(new Date(t.dueDate!), "EEE, MMM d")
                } · ~${t.estimatedMinutes}m)`
            )
            .join("\n")
        : "- No deadlines inside the next 72 hours.";

    return {
      reply: `Here is your live **Deadline Triage Report**:\n\n**Overdue Tasks (${overdue.length}):**\n${overdueList}\n\n**Due Within 72 Hours (${upcomingSoon.length}):**\n${soonList}\n\n**3-Step Deadline Recovery Framework:**\n1. **Stop the bleeding:** Clear any overdue task under 30 minutes immediately to rebuild momentum.\n2. **Timebox heavy overdue work:** Aim for an 80% shippable draft before polishing details.\n3. **Renegotiate low-priority items:** Shift low-priority tasks without hard dates out by 3–5 days so high-priority deadlines stay protected.`,
      suggestedTasks:
        overdue.length > 0
          ? makeSuggested([
              {
                title: "15-min deadline triage & reschedule audit",
                description:
                  "Review overdue tasks, commit to finishing top 2 today, and update realistic dates on the rest.",
                priority: "high",
                category: "General",
                dayOffset: 0,
                estimatedMinutes: 15,
              },
            ])
          : null,
    };
  }

  // Intent 5: Break project into smaller tasks
  if (/(break|project|split|subtask|decompose|steps|roadmap|smaller task)/.test(lower)) {
    const projectTopic = cleanGoalSubject(
      message.replace(/break (down )?(my )?/i, "").replace(/into smaller tasks/i, "")
    );
    const label =
      projectTopic.length > 3 && projectTopic !== "your target goal"
        ? projectTopic
        : "your project";

    return {
      reply: `I've broken **${label}** down into **4 bite-sized, shippable milestones** so you can move forward immediately without scope paralysis:\n\n1. **Define core deliverable & MVP checklist** (Day 1 · 40m)\n2. **Build skeleton / architecture & key resources** (Day 2 · 60m)\n3. **Complete core implementation vertical slice** (Day 4 · 90m)\n4. **QA test, polish documentation & final review** (Day 6 · 50m)\n\nClick **"+ Add Task"** on any card below to save it straight to your dashboard, or open **AI Goal Generator** for a 7–10 task multi-week plan!`,
      suggestedTasks: makeSuggested([
        {
          title: `Define MVP scope & checklist for ${label}`,
          description: "Write 3–5 must-have outcomes and explicitly park nice-to-have ideas.",
          priority: "high",
          category: "Project",
          dayOffset: 1,
          estimatedMinutes: 40,
        },
        {
          title: `Set up foundation & architecture for ${label}`,
          description: "Prepare folder structure, outline/schema, and required assets.",
          priority: "high",
          category: "Project",
          dayOffset: 2,
          estimatedMinutes: 60,
        },
        {
          title: `Execute core vertical slice of ${label}`,
          description: "Build the primary end-to-end deliverable so momentum is tangible.",
          priority: "high",
          category: "Project",
          dayOffset: 4,
          estimatedMinutes: 90,
        },
        {
          title: `Test, review & polish final version of ${label}`,
          description: "Fix edge cases, proofread outputs, and prepare presentation summary.",
          priority: "medium",
          category: "Project",
          dayOffset: 6,
          estimatedMinutes: 50,
        },
      ]),
    };
  }

  // Intent 6: Productivity improvement plan
  if (/(productivity|improve|habit|focus|procrastinat|efficiency|burnout|streak)/.test(lower)) {
    const highRatio =
      pending.length > 0 ? Math.round((highPri.length / pending.length) * 100) : 0;

    return {
      reply: `Here is a personalized **Productivity Improvement Plan** tailored to your live metrics:\n\n- **Current Completion Rate:** **${prodPct}%** (${completed.length} of ${total} total tasks completed)\n- **High-Priority Load:** **${highPri.length}** pending (${highRatio}% of active queue)\n- **Daily Target:** **${user.dailyGoal} tasks/day** · **Focus Sprint:** **${user.focusMinutes} min**\n\n**4 High-Impact Upgrades for This Week:**\n1. **Rule of 3:** Pick only 3 non-negotiable tasks each morning. Treat everything else as a bonus.\n2. **Protect Peak Hours (${String(user.workStartHour).padStart(2, "0")}:00–${String(Math.min(22, user.workStartHour + 3)).padStart(2, "0")}:00):** Batch email, chat, and admin outside this window.\n3. **Eliminate Task Ambiguity:** Rewrite vague titles with a concrete verb + deliverable (e.g., *"Draft slides 1–4"* instead of *"Work on deck"*).\n4. **Prevent Priority Inflation:** ${
        highRatio > 50
          ? "Over half your pending list is marked High — downgrade 1–2 items to Medium so urgent items stand out."
          : "Your priority balance looks healthy — keep defending your focus blocks!"
      }`,
      suggestedTasks: makeSuggested([
        {
          title: "Run 10-min morning Rule-of-3 priority check",
          description: "Lock your top 3 outcomes before opening messaging or social apps.",
          priority: "medium",
          category: "Personal",
          dayOffset: 1,
          estimatedMinutes: 15,
        },
        {
          title: "Complete Sunday weekly productivity review",
          description: "Inspect TaskPilot Analytics, clear stale tasks, and plan next week's deadlines.",
          priority: "low",
          category: "Personal",
          dayOffset: 3,
          estimatedMinutes: 25,
        },
      ]),
    };
  }

  // Fallback intelligent response grounded in prompt + live DB state
  const topTask = ranked[0];
  return {
    reply: `I analyzed your question: *"${message.slice(0, 140)}"* alongside your live **TaskPilot AI** workspace (**${completed.length} completed**, **${pending.length} pending**, **${overdue.length} overdue**, **${prodPct}% completion rate**).\n\n${
      topTask
        ? `Right now your strongest lever is focusing on **${topTask.title}** (\`${topTask.priority.toUpperCase()}\`, ~${topTask.estimatedMinutes}m). `
        : ""
    }To help you execute right away, I've turned your request into a couple of concrete starter tasks below, or you can ask me:\n- *"What should I do today?"*\n- *"Create a study plan for me"*\n- *"Help me manage my deadlines"*\n- *"Break my project into smaller tasks"*`,
    suggestedTasks: makeSuggested([
      {
        title: `Action step: ${cleanGoalSubject(message).slice(0, 62)}`,
        description: `Created from your assistant conversation: "${message.slice(0, 140)}"`,
        priority: "medium",
        category: "General",
        dayOffset: 1,
        estimatedMinutes: 45,
      },
    ]),
  };
}

export async function generateAssistantChatReply(params: {
  message: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  allTasks: TaskRow[];
  user: SafeUser;
}): Promise<AiResult<ChatReplyOutput>> {
  const cfg = resolveAiConfig();
  if (!cfg.apiKey) {
    return {
      mode: "demo",
      provider: "Demo Mode",
      model: "deterministic-planner-v1",
      notice:
        "Demo Mode active — add OPENAI_API_KEY in server environment variables for live LLM conversation. Responses still inspect your real database tasks.",
      data: buildDemoChatReply(params.message, params.allTasks, params.user),
    };
  }

  try {
    const pending = params.allTasks.filter((t) => t.status === "pending");
    const completed = params.allTasks.filter((t) => t.status === "completed");
    const overdue = pending.filter((t) => isTaskOverdue(t.dueDate, t.status));

    const taskSnapshot = pending.slice(0, 16).map((t) => ({
      title: t.title,
      priority: t.priority,
      category: t.category,
      dueDate: t.dueDate ? format(new Date(t.dueDate), "yyyy-MM-dd") : "none",
      overdue: isTaskOverdue(t.dueDate, t.status),
      estimatedMinutes: t.estimatedMinutes,
    }));

    const systemPrompt = `You are TaskPilot AI Assistant — a sharp, encouraging, actionable personal AI productivity agent.
User: ${params.user.name} (${params.user.roleTitle})
Daily Task Goal: ${params.user.dailyGoal} | Focus Sprint: ${params.user.focusMinutes}m | Hours: ${params.user.workStartHour}:00-${params.user.workEndHour}:00
Today: ${format(new Date(), "EEEE, yyyy-MM-dd")}
Workspace stats: ${params.allTasks.length} total, ${completed.length} completed, ${pending.length} pending, ${overdue.length} overdue.
Pending tasks JSON: ${JSON.stringify(taskSnapshot)}

Respond ONLY with valid JSON:
{
  "reply": "Clear, helpful markdown-formatted response referencing the user's real tasks and deadlines where relevant.",
  "suggestedTasks": null OR up to 4 actionable tasks the user might want to add to their dashboard:
  [
    {
      "title": "Actionable task title",
      "description": "Concise detail",
      "priority": "high" | "medium" | "low",
      "category": "Study" | "Project" | "Work" | "Personal" | "Health" | "Research" | "General",
      "dayOffset": 1,
      "estimatedMinutes": 45
    }
  ]
}
Include suggestedTasks whenever the user asks for a study plan, project breakdown, new goal steps, or habit routine.`;

    const recentHistory = params.history.slice(-8).map((m) => ({
      role: m.role,
      content: m.content.slice(0, 1000),
    }));

    const { content, cfg: usedCfg } = await callChatCompletion(
      [
        { role: "system", content: systemPrompt },
        ...recentHistory,
        { role: "user", content: params.message },
      ],
      { jsonMode: true, temperature: 0.6, maxTokens: 1400 }
    );

    const parsed = chatZod.parse(extractJsonObject(content));
    const baseDate = startOfDay(new Date());

    const suggested =
      parsed.suggestedTasks && parsed.suggestedTasks.length > 0
        ? parsed.suggestedTasks.map((st, i) => ({
            id: `ai-chat-${crypto.randomBytes(3).toString("hex")}-${i + 1}`,
            title: st.title.slice(0, 120),
            description: st.description.slice(0, 320),
            priority: st.priority,
            category: st.category || "General",
            dayOffset: st.dayOffset,
            dueDate: format(addDays(baseDate, st.dayOffset), "yyyy-MM-dd"),
            estimatedMinutes: st.estimatedMinutes,
            selected: true,
            addedToDashboard: false,
          }))
        : null;

    return {
      mode: "live",
      provider: usedCfg.provider,
      model: usedCfg.model,
      data: {
        reply: parsed.reply,
        suggestedTasks: suggested,
      },
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Unknown error";
    return {
      mode: "demo",
      provider: "Demo Mode (Fallback)",
      model: "deterministic-planner-v1",
      notice: `Live AI API request unavailable (${reason.slice(
        0,
        100
      )}). Responded using clearly labelled Demo Mode grounded in your live tasks.`,
      data: buildDemoChatReply(params.message, params.allTasks, params.user),
    };
  }
}
