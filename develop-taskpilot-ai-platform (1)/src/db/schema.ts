import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export interface GeneratedTaskItem {
  id: string;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  category: string;
  dueDate: string; // ISO date string YYYY-MM-DD
  dayOffset: number;
  estimatedMinutes: number;
  phase?: string;
  selected?: boolean;
  addedToDashboard?: boolean;
}

export interface DailyPlanBlock {
  id: string;
  startTime: string; // e.g. "09:00"
  endTime: string; // e.g. "10:15"
  title: string;
  description: string;
  type: "deep_work" | "quick_win" | "review" | "break" | "admin";
  priority: "high" | "medium" | "low";
  category: string;
  taskId?: string | null;
  reason: string;
  durationMinutes: number;
}

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  roleTitle: text("role_title").notNull().default("Student & Builder"),
  avatarUrl: text("avatar_url"),
  dailyGoal: integer("daily_goal").notNull().default(5),
  workStartHour: integer("work_start_hour").notNull().default(9),
  workEndHour: integer("work_end_hour").notNull().default(21),
  focusMinutes: integer("focus_minutes").notNull().default(50),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const goalPlans = pgTable(
  "goal_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    goalPrompt: text("goal_prompt").notNull(),
    timeframeDays: integer("timeframe_days").notNull().default(14),
    summary: text("summary").notNull(),
    strategyTips: jsonb("strategy_tips").$type<string[]>().notNull().default([]),
    generatedTasks: jsonb("generated_tasks").$type<GeneratedTaskItem[]>().notNull(),
    addedCount: integer("added_count").notNull().default(0),
    usedAiMode: text("used_ai_mode").notNull().default("demo"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("goal_plans_user_idx").on(table.userId)]
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default("General"),
    priority: text("priority").notNull().default("medium"), // high | medium | low
    status: text("status").notNull().default("pending"), // pending | completed
    dueDate: timestamp("due_date", { withTimezone: true }),
    estimatedMinutes: integer("estimated_minutes").notNull().default(45),
    source: text("source").notNull().default("manual"), // manual | ai_goal | ai_chat
    goalPlanId: uuid("goal_plan_id").references(() => goalPlans.id, {
      onDelete: "set null",
    }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("tasks_user_idx").on(table.userId),
    index("tasks_user_status_idx").on(table.userId, table.status),
    index("tasks_user_due_idx").on(table.userId, table.dueDate),
  ]
);

export const dailyPlans = pgTable(
  "daily_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planDate: text("plan_date").notNull(), // YYYY-MM-DD
    summary: text("summary").notNull(),
    focusTip: text("focus_tip").notNull(),
    energyPeak: text("energy_peak").notNull().default("Morning Deep Focus"),
    focusNote: text("focus_note").notNull().default(""),
    blocks: jsonb("blocks").$type<DailyPlanBlock[]>().notNull(),
    usedAiMode: text("used_ai_mode").notNull().default("demo"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("daily_plans_user_date_idx").on(table.userId, table.planDate)]
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // user | assistant
    content: text("content").notNull(),
    suggestedTasks: jsonb("suggested_tasks").$type<GeneratedTaskItem[] | null>(),
    usedAiMode: text("used_ai_mode").notNull().default("demo"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("chat_messages_user_idx").on(table.userId)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: uuid("task_id").references(() => tasks.id, { onDelete: "set null" }),
    type: text("type").notNull(), // overdue | upcoming | completed | daily_reminder | ai_plan
    title: text("title").notNull(),
    message: text("message").notNull(),
    dedupeKey: text("dedupe_key"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("notifications_user_idx").on(table.userId),
    index("notifications_user_read_idx").on(table.userId, table.isRead),
  ]
);

export type UserRow = typeof users.$inferSelect;
export type TaskRow = typeof tasks.$inferSelect;
export type GoalPlanRow = typeof goalPlans.$inferSelect;
export type DailyPlanRow = typeof dailyPlans.$inferSelect;
export type ChatMessageRow = typeof chatMessages.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
