import Link from "next/link";
import { ArrowLeft, LayoutDashboard } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#040711] px-4 text-center">
      <BrandLogo size="lg" />
      <div className="glass-panel mt-8 max-w-md rounded-3xl p-8">
        <p className="font-mono text-xs font-semibold tracking-widest text-sky-400 uppercase">
          404 · Route Not Found
        </p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-white">
          This orbit doesn&apos;t exist
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          The page you requested may have been moved or does not exist inside
          TaskPilot AI.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
          <Link
            href="/"
            className="btn-glass inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home Page
          </Link>
          <Link
            href="/dashboard"
            className="btn-electric inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Open Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
