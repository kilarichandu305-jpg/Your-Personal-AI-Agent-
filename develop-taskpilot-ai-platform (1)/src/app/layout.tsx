import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/toast-provider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "TaskPilot AI – Personal AI Agent",
  description:
    "Your Personal AI Agent – Plan Smart, Work Better. Organize tasks, decompose goals with AI, schedule your day, chat with your AI assistant, and track live productivity analytics.",
  keywords: [
    "TaskPilot AI",
    "AI task manager",
    "personal AI agent",
    "AI daily planner",
    "goal to task generator",
    "productivity analytics",
  ],
};

export const viewport: Viewport = {
  themeColor: "#040711",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark ${inter.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen bg-[#040711] font-sans text-slate-50 antialiased selection:bg-violet-500/35 selection:text-white">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
