import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  className?: string;
}

export function BrandLogo({
  size = "md",
  showTagline = false,
  className,
}: BrandLogoProps) {
  const iconDim =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const textClass =
    size === "sm" ? "text-base" : size === "lg" ? "text-xl" : "text-lg";

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 p-[1px] shadow-lg shadow-indigo-500/30",
          iconDim
        )}
      >
        <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#070d1f]/90">
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className="h-[68%] w-[68%]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="tpLogoGrad"
                x1="4"
                y1="4"
                x2="28"
                y2="28"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="52%" stopColor="#6366F1" />
                <stop offset="100%" stopColor="#A855F7" />
              </linearGradient>
            </defs>
            {/* Pilot arrow / orbital paper-plane */}
            <path
              d="M5.5 14.8L26.2 5.8C27 5.45 27.75 6.22 27.38 7L18.1 26.8C17.68 27.7 16.38 27.6 16.09 26.65L13.7 18.85L5.85 16.82C4.92 16.58 4.64 15.18 5.5 14.8Z"
              fill="url(#tpLogoGrad)"
            />
            <path
              d="M13.7 18.85L26.8 6.2"
              stroke="#E0F2FE"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.85"
            />
            {/* Small AI spark */}
            <circle cx="8" cy="8" r="1.7" fill="#38BDF8" />
          </svg>
        </div>
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display font-bold tracking-tight text-white",
            textClass
          )}
        >
          TaskPilot{" "}
          <span className="bg-gradient-to-r from-sky-400 via-blue-400 to-violet-400 bg-clip-text text-transparent">
            AI
          </span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] font-medium tracking-wide text-slate-400">
            Personal AI Agent
          </span>
        )}
      </div>
    </div>
  );
}
