import { addDays, format, setHours, setMinutes, subDays } from "date-fns";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  users,
  tasks,
  goalPlans,
  dailyPlans,
  chatMessages,
  notifications,
  type UserRow,
  type GeneratedTaskItem,
  type DailyPlanBlock,
} from "@/db/schema";
import { hashPassword } from "./auth";
import { syncUserNotifications } from "./notifications";

export const DEMO_EMAIL = "alex@taskpilot.ai";
export const DEMO_PASSWORD = "TaskPilot2026!";

function atTime(base: Date, hour: number, minute = 0): Date {
  return setMinutes(setHours(new Date(base), hour), minute);
}

/**
 * Ensures the flagship demo account (alex@taskpilot.ai) exists and has realistic,
 * rich productivity records for instant demonstration & analytics charts.
 */
export async function ensureDemoUserSeeded(): Promise<UserRow> {
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, DEMO_EMAIL))
    .limit(1);

  if (existing) {
    return existing;
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const [createdUser] = await db
    .insert(users)
    .values({
      name: "Alex Rivera",
      email: DEMO_EMAIL,
      passwordHash,
      roleTitle: "CS Senior & AI Hackathon Builder",
      avatarUrl: "/images/user-avatar-alex.png",
      dailyGoal: 5,
      workStartHour: 9,
      workEndHour: 21,
      focusMinutes: 50,
    })
    .onConflictDoNothing({ target: users.email })
    .returning();

  const user =
    createdUser ??
    (
      await db
        .select()
        .from(users)
        .where(eq(users.email, DEMO_EMAIL))
        .limit(1)
    )[0];

  const existingTasks = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(eq(tasks.userId, user.id))
    .limit(1);

  if (existingTasks.length > 0) {
    return user;
  }

  const now = new Date();
  const todayStr = format(now, "yyyy-MM-dd");

  // 1. Seed a saved AI Goal-to-Task Plan
  const seededGeneratedTasks: GeneratedTaskItem[] = [
    {
      id: "gp-1",
      title: "Audit syllabus & rank high-weightage exam modules",
      description:
        "Review past 3 years of exam papers for OS, DBMS, and Machine Learning to map top scoring chapters.",
      priority: "high",
      category: "Study",
      dueDate: format(addDays(now, 1), "yyyy-MM-dd"),
      dayOffset: 1,
      estimatedMinutes: 60,
      phase: "Phase 1 · Audit & Blueprint",
      selected: true,
      addedToDashboard: true,
    },
    {
      id: "gp-2",
      title: "Master Operating Systems process scheduling & deadlocks",
      description:
        "Work through banker's algorithm, semaphores, and CPU scheduling numerical sets.",
      priority: "high",
      category: "Study",
      dueDate: format(addDays(now, 3), "yyyy-MM-dd"),
      dayOffset: 3,
      estimatedMinutes: 90,
      phase: "Phase 2 · Core Concept Mastery",
      selected: true,
      addedToDashboard: true,
    },
    {
      id: "gp-3",
      title: "DBMS normalization, indexing & transaction isolation practice",
      description:
        "Solve 15 SQL optimization queries and draw B+ tree insertion/deletion examples.",
      priority: "high",
      category: "Study",
      dueDate: format(addDays(now, 6), "yyyy-MM-dd"),
      dayOffset: 6,
      estimatedMinutes: 85,
      phase: "Phase 2 · Core Concept Mastery",
      selected: true,
      addedToDashboard: false,
    },
    {
      id: "gp-4",
      title: "Machine Learning derivations & formula sheet compilation",
      description:
        "Condense gradient descent, SVM margins, regularization, and evaluation metrics onto 2 review sheets.",
      priority: "medium",
      category: "Study",
      dueDate: format(addDays(now, 9), "yyyy-MM-dd"),
      dayOffset: 9,
      estimatedMinutes: 75,
      phase: "Phase 3 · Synthesis & Practice",
      selected: true,
      addedToDashboard: false,
    },
    {
      id: "gp-5",
      title: "Take timed full-length mock exam #1 & error log",
      description:
        "Simulate 3-hour exam window without notes, then categorize every missed concept for targeted review.",
      priority: "high",
      category: "Study",
      dueDate: format(addDays(now, 12), "yyyy-MM-dd"),
      dayOffset: 12,
      estimatedMinutes: 120,
      phase: "Phase 4 · Timed Drills & Revision",
      selected: true,
      addedToDashboard: false,
    },
    {
      id: "gp-6",
      title: "Final active-recall spaced repetition sprint",
      description:
        "Light flashcard review, formula checks, and early rest before exam morning.",
      priority: "medium",
      category: "Study",
      dueDate: format(addDays(now, 14), "yyyy-MM-dd"),
      dayOffset: 14,
      estimatedMinutes: 60,
      phase: "Phase 4 · Timed Drills & Revision",
      selected: true,
      addedToDashboard: false,
    },
  ];

  const [savedGoal] = await db
    .insert(goalPlans)
    .values({
      userId: user.id,
      goalPrompt: "I want to prepare for my semester examinations in 15 days.",
      timeframeDays: 15,
      summary:
        "A 4-phase, 15-day exam mastery roadmap balancing deep conceptual coverage with spaced repetition and timed mock papers.",
      strategyTips: [
        "Use 50/10 deep-focus cycles and keep your phone in another room during numerical problem sets.",
        "Follow the 80/20 rule: prioritize topics appearing in 2+ past university papers first.",
        "Dedicate the final 20% of your window exclusively to active recall and error-log remediation.",
      ],
      generatedTasks: seededGeneratedTasks,
      addedCount: 2,
      usedAiMode: "demo",
    })
    .returning();

  // 2. Seed 18 realistic tasks across overdue, today, upcoming, and completed (spanning past 45 days for rich analytics)
  const insertedTasks = await db
    .insert(tasks)
    .values([
      // Overdue (2)
      {
        userId: user.id,
        title: "Submit Distributed Systems Lab 4 Report",
        description:
          "Finalize Raft consensus latency graphs, export appendix screenshots, and upload PDF to the course portal.",
        category: "Study",
        priority: "high",
        status: "pending",
        dueDate: atTime(subDays(now, 2), 23, 59),
        estimatedMinutes: 60,
        source: "manual",
        createdAt: subDays(now, 6),
      },
      {
        userId: user.id,
        title: "Reply to internship mentor feedback email",
        description:
          "Send updated portfolio link and propose two 30-minute slots for the architecture walkthrough.",
        category: "Work",
        priority: "medium",
        status: "pending",
        dueDate: atTime(subDays(now, 1), 18, 0),
        estimatedMinutes: 25,
        source: "manual",
        createdAt: subDays(now, 4),
      },

      // Due Today (4 pending)
      {
        userId: user.id,
        title: "Polish TaskPilot AI Hackathon Pitch Deck",
        description:
          "Refine problem statement slide, live demo script, system architecture diagram, and impact metrics.",
        category: "Project",
        priority: "high",
        status: "pending",
        dueDate: atTime(now, 23, 59),
        estimatedMinutes: 75,
        source: "manual",
        createdAt: subDays(now, 3),
      },
      {
        userId: user.id,
        title: "Review Neural Networks Backpropagation Notes",
        description:
          "Re-derive chain rule steps for multi-layer perceptrons and solve 5 practice gradient problems.",
        category: "Study",
        priority: "high",
        status: "pending",
        dueDate: atTime(now, 23, 59),
        estimatedMinutes: 50,
        source: "ai_goal",
        goalPlanId: savedGoal.id,
        createdAt: subDays(now, 2),
      },
      {
        userId: user.id,
        title: "Record 2-minute live AI Agent demo walkthrough",
        description:
          "Capture smooth screen recording showing Goal Generator, Daily Planner, and Analytics dashboard.",
        category: "Project",
        priority: "medium",
        status: "pending",
        dueDate: atTime(now, 23, 59),
        estimatedMinutes: 40,
        source: "manual",
        createdAt: subDays(now, 1),
      },
      {
        userId: user.id,
        title: "Evening 30-min mobility & run session",
        description:
          "Outdoor easy 4km jog followed by shoulder/neck stretching to reset focus.",
        category: "Health",
        priority: "low",
        status: "pending",
        dueDate: atTime(now, 23, 59),
        estimatedMinutes: 35,
        source: "manual",
        createdAt: subDays(now, 1),
      },

      // Upcoming (5 pending)
      {
        userId: user.id,
        title: "Audit syllabus & rank high-weightage exam modules",
        description:
          "Review past 3 years of exam papers for OS, DBMS, and Machine Learning to map top scoring chapters.",
        category: "Study",
        priority: "high",
        status: "pending",
        dueDate: atTime(addDays(now, 1), 23, 59),
        estimatedMinutes: 60,
        source: "ai_goal",
        goalPlanId: savedGoal.id,
        createdAt: subDays(now, 1),
      },
      {
        userId: user.id,
        title: "Refactor API rate-limiting middleware",
        description:
          "Add sliding-window counters and clean 429 retry headers for the student developer club backend.",
        category: "Work",
        priority: "medium",
        status: "pending",
        dueDate: atTime(addDays(now, 2), 19, 0),
        estimatedMinutes: 55,
        source: "manual",
        createdAt: subDays(now, 2),
      },
      {
        userId: user.id,
        title: "Master Operating Systems process scheduling & deadlocks",
        description:
          "Work through banker's algorithm, semaphores, and CPU scheduling numerical sets.",
        category: "Study",
        priority: "high",
        status: "pending",
        dueDate: atTime(addDays(now, 3), 23, 59),
        estimatedMinutes: 90,
        source: "ai_goal",
        goalPlanId: savedGoal.id,
        createdAt: now,
      },
      {
        userId: user.id,
        title: "Synthesize 3 recent Agentic RAG research papers",
        description:
          "Extract evaluation benchmarks and failure-mode citations into Zotero for capstone literature review.",
        category: "Research",
        priority: "medium",
        status: "pending",
        dueDate: atTime(addDays(now, 5), 23, 59),
        estimatedMinutes: 80,
        source: "manual",
        createdAt: now,
      },
      {
        userId: user.id,
        title: "Organize cloud receipts & monthly budget sheet",
        description:
          "Check student credit expiration dates on hosting platforms and review monthly subscription spend.",
        category: "Personal",
        priority: "low",
        status: "pending",
        dueDate: atTime(addDays(now, 7), 23, 59),
        estimatedMinutes: 30,
        source: "manual",
        createdAt: now,
      },

      // Completed tasks distributed across today, this week, and past weeks/months
      {
        userId: user.id,
        title: "Design PostgreSQL schema & Drizzle migrations",
        description:
          "Model normalized tables for users, tasks, AI goal plans, daily schedules, chat messages, and notifications.",
        category: "Project",
        priority: "high",
        status: "completed",
        dueDate: atTime(now, 12, 0),
        completedAt: atTime(now, 10, 20),
        estimatedMinutes: 65,
        source: "manual",
        createdAt: subDays(now, 2),
      },
      {
        userId: user.id,
        title: "Complete LeetCode Dynamic Programming set (4 problems)",
        description:
          "Solved House Robber II, Coin Change, LIS, and Edit Distance with optimal space complexity.",
        category: "Study",
        priority: "medium",
        status: "completed",
        dueDate: atTime(now, 15, 0),
        completedAt: atTime(now, 8, 45),
        estimatedMinutes: 60,
        source: "manual",
        createdAt: subDays(now, 2),
      },
      {
        userId: user.id,
        title: "Implement JWT session authentication flow",
        description:
          "Set up HttpOnly cookies, bcrypt password hashing, and protected route wrappers.",
        category: "Project",
        priority: "high",
        status: "completed",
        dueDate: atTime(subDays(now, 1), 20, 0),
        completedAt: atTime(subDays(now, 1), 17, 15),
        estimatedMinutes: 70,
        source: "manual",
        createdAt: subDays(now, 4),
      },
      {
        userId: user.id,
        title: "Morning strength training & hydration goal",
        description: "45-min upper body circuit and 3L water intake logged.",
        category: "Health",
        priority: "low",
        status: "completed",
        dueDate: atTime(subDays(now, 1), 10, 0),
        completedAt: atTime(subDays(now, 1), 9, 10),
        estimatedMinutes: 45,
        source: "manual",
        createdAt: subDays(now, 3),
      },
      {
        userId: user.id,
        title: "Read Chapter 7: Transformer Attention Mechanisms",
        description:
          "Annotated multi-head self-attention equations and KV-cache memory math.",
        category: "Research",
        priority: "high",
        status: "completed",
        dueDate: atTime(subDays(now, 2), 21, 0),
        completedAt: atTime(subDays(now, 2), 19, 30),
        estimatedMinutes: 75,
        source: "manual",
        createdAt: subDays(now, 5),
      },
      {
        userId: user.id,
        title: "Sync with hackathon teammate on UI design tokens",
        description:
          "Aligned on dark navy glassmorphism palette, electric blue-violet gradients, and typography scale.",
        category: "Project",
        priority: "medium",
        status: "completed",
        dueDate: atTime(subDays(now, 3), 18, 0),
        completedAt: atTime(subDays(now, 3), 16, 40),
        estimatedMinutes: 30,
        source: "manual",
        createdAt: subDays(now, 6),
      },
      {
        userId: user.id,
        title: "DBMS ER-Diagram assignment submission",
        description:
          "Normalized university library database schema to BCNF and submitted PDF.",
        category: "Study",
        priority: "high",
        status: "completed",
        dueDate: atTime(subDays(now, 4), 23, 59),
        completedAt: atTime(subDays(now, 4), 20, 10),
        estimatedMinutes: 90,
        source: "manual",
        createdAt: subDays(now, 8),
      },
      {
        userId: user.id,
        title: "Weekly desktop & Notion workspace cleanup",
        description: "Archived completed sprint files and updated exam countdown.",
        category: "Personal",
        priority: "low",
        status: "completed",
        dueDate: atTime(subDays(now, 5), 18, 0),
        completedAt: atTime(subDays(now, 5), 15, 25),
        estimatedMinutes: 25,
        source: "manual",
        createdAt: subDays(now, 7),
      },
      {
        userId: user.id,
        title: "Code review PR #42 for campus events web app",
        description: "Verified responsive breakpoints and accessibility focus states.",
        category: "Work",
        priority: "medium",
        status: "completed",
        dueDate: atTime(subDays(now, 6), 19, 0),
        completedAt: atTime(subDays(now, 6), 14, 0),
        estimatedMinutes: 40,
        source: "manual",
        createdAt: subDays(now, 9),
      },
      // Older completions for rich weekly & monthly charts
      {
        userId: user.id,
        title: "Complete Software Engineering sprint retrospective",
        description: "Documented velocity improvements and test coverage goals.",
        category: "Work",
        priority: "medium",
        status: "completed",
        dueDate: atTime(subDays(now, 10), 17, 0),
        completedAt: atTime(subDays(now, 10), 16, 0),
        estimatedMinutes: 45,
        source: "manual",
        createdAt: subDays(now, 13),
      },
      {
        userId: user.id,
        title: "Linear Algebra eigenvalues worksheet",
        description: "Finished SVD and orthogonality problem set.",
        category: "Study",
        priority: "high",
        status: "completed",
        dueDate: atTime(subDays(now, 12), 23, 0),
        completedAt: atTime(subDays(now, 12), 20, 30),
        estimatedMinutes: 80,
        source: "manual",
        createdAt: subDays(now, 16),
      },
      {
        userId: user.id,
        title: "Benchmark OpenAI structured JSON latency",
        description: "Measured prompt token optimization for goal decomposition.",
        category: "Research",
        priority: "medium",
        status: "completed",
        dueDate: atTime(subDays(now, 18), 18, 0),
        completedAt: atTime(subDays(now, 18), 15, 45),
        estimatedMinutes: 55,
        source: "manual",
        createdAt: subDays(now, 21),
      },
      {
        userId: user.id,
        title: "Update GitHub README & technical portfolio",
        description: "Added architecture diagrams and live demo previews.",
        category: "Personal",
        priority: "low",
        status: "completed",
        dueDate: atTime(subDays(now, 24), 20, 0),
        completedAt: atTime(subDays(now, 24), 18, 20),
        estimatedMinutes: 50,
        source: "manual",
        createdAt: subDays(now, 27),
      },
      {
        userId: user.id,
        title: "Midterm Computer Networks revision sprint",
        description: "Reviewed TCP congestion control, BGP, and DNS caching.",
        category: "Study",
        priority: "high",
        status: "completed",
        dueDate: atTime(subDays(now, 36), 21, 0),
        completedAt: atTime(subDays(now, 36), 19, 0),
        estimatedMinutes: 95,
        source: "manual",
        createdAt: subDays(now, 40),
      },
      {
        userId: user.id,
        title: "Deploy student hackathon registration prototype",
        description: "Set up PostgreSQL connection pool and confirmation alerts.",
        category: "Project",
        priority: "high",
        status: "completed",
        dueDate: atTime(subDays(now, 44), 22, 0),
        completedAt: atTime(subDays(now, 44), 21, 0),
        estimatedMinutes: 110,
        source: "manual",
        createdAt: subDays(now, 48),
      },
    ])
    .returning();

  const findTaskId = (prefix: string) =>
    insertedTasks.find((t) => t.title.startsWith(prefix))?.id ?? null;

  // 3. Seed Today's AI Daily Plan
  const seededBlocks: DailyPlanBlock[] = [
    {
      id: "blk-1",
      startTime: "09:00",
      endTime: "10:00",
      title: "Submit Distributed Systems Lab 4 Report",
      description:
        "Clear your most critical overdue academic deliverable while cognitive energy is peaking.",
      type: "deep_work",
      priority: "high",
      category: "Study",
      taskId: findTaskId("Submit Distributed Systems"),
      reason: "Overdue high-priority task — eliminates deadline drag immediately.",
      durationMinutes: 60,
    },
    {
      id: "blk-2",
      startTime: "10:00",
      endTime: "10:15",
      title: "Mindful Recovery & Hydration Break",
      description: "Step away from screens, stretch, and refill water before your pitch sprint.",
      type: "break",
      priority: "low",
      category: "Health",
      taskId: null,
      reason: "Protects deep-work retention between heavy cognitive blocks.",
      durationMinutes: 15,
    },
    {
      id: "blk-3",
      startTime: "10:15",
      endTime: "11:30",
      title: "Polish TaskPilot AI Hackathon Pitch Deck",
      description:
        "Tighten storytelling, architecture slide, and hackathon demo pacing.",
      type: "deep_work",
      priority: "high",
      category: "Project",
      taskId: findTaskId("Polish TaskPilot AI"),
      reason: "High-impact deliverable due today.",
      durationMinutes: 75,
    },
    {
      id: "blk-4",
      startTime: "11:45",
      endTime: "12:15",
      title: "Reply to internship mentor feedback email",
      description: "Quick win before lunch to clear your remaining overdue inbox item.",
      type: "quick_win",
      priority: "medium",
      category: "Work",
      taskId: findTaskId("Reply to internship mentor"),
      reason: "Low-friction 25m overdue task ideal after an intense sprint.",
      durationMinutes: 30,
    },
    {
      id: "blk-5",
      startTime: "14:00",
      endTime: "14:50",
      title: "Review Neural Networks Backpropagation Notes",
      description: "Active recall derivations + 5 timed gradient problems.",
      type: "deep_work",
      priority: "high",
      category: "Study",
      taskId: findTaskId("Review Neural Networks"),
      reason: "Aligned with your 15-day semester exam goal roadmap.",
      durationMinutes: 50,
    },
    {
      id: "blk-6",
      startTime: "15:30",
      endTime: "16:10",
      title: "Record 2-minute live AI Agent demo walkthrough",
      description: "Capture crisp product walkthrough while pitch context is fresh.",
      type: "quick_win",
      priority: "medium",
      category: "Project",
      taskId: findTaskId("Record 2-minute live AI"),
      reason: "Builds directly on your morning pitch deck progress.",
      durationMinutes: 40,
    },
    {
      id: "blk-7",
      startTime: "17:30",
      endTime: "18:05",
      title: "Evening 30-min mobility & run session",
      description: "Reset cortisol and lock in memory consolidation from afternoon study.",
      type: "break",
      priority: "low",
      category: "Health",
      taskId: findTaskId("Evening 30-min mobility"),
      reason: "Sustains high productivity streak without burnout.",
      durationMinutes: 35,
    },
    {
      id: "blk-8",
      startTime: "20:00",
      endTime: "20:20",
      title: "Daily Shutdown & Tomorrow's Top 3 Check",
      description: "Log completed tasks, review tomorrow's syllabus audit, and close open tabs.",
      type: "review",
      priority: "low",
      category: "General",
      taskId: null,
      reason: "Reduces morning decision fatigue by pre-committing priorities.",
      durationMinutes: 20,
    },
  ];

  await db.insert(dailyPlans).values({
    userId: user.id,
    planDate: todayStr,
    summary:
      "Front-loaded schedule targeting your 2 overdue items first, followed by hackathon pitch readiness and exam prep with deliberate recovery breaks.",
    focusTip:
      "Batch communication after 11:45 AM so your first 2.5 hours stay 100% protected for Lab 4 and your pitch deck.",
    energyPeak: "09:00 – 11:30 Morning Deep Focus",
    focusNote: "Prioritize overdue items before afternoon study blocks.",
    blocks: seededBlocks,
    usedAiMode: "demo",
  });

  // 4. Seed initial assistant welcome message
  await db.insert(chatMessages).values([
    {
      userId: user.id,
      role: "assistant",
      content:
        "Welcome back, **Alex**! I'm **TaskPilot AI Assistant**, connected directly to your live tasks, deadlines, and study goals.\n\nRight now I see **2 overdue tasks** and **4 tasks due today**. Ask me what you should tackle next, request a tailored study plan, or drop a big project goal and I'll break it into actionable tasks you can add in one click.",
      suggestedTasks: null,
      usedAiMode: "demo",
      createdAt: subDays(now, 0),
    },
  ]);

  // 5. Seed a completion notification + sync dynamic reminders
  await db.insert(notifications).values({
    userId: user.id,
    taskId: findTaskId("Design PostgreSQL schema"),
    type: "completed",
    title: "Task Completed: Design PostgreSQL schema & Drizzle migrations",
    message: "Great momentum! You've already completed 2 tasks today toward your goal of 5.",
    isRead: true,
    createdAt: atTime(now, 10, 21),
  });

  await syncUserNotifications(user.id);

  return user;
}
