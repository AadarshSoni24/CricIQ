import { cn } from "@/lib/utils"
import type { Team } from "@/lib/cric-data"

type Props = {
  team: Team
  size?: "sm" | "md" | "lg"
  className?: string
}

const sizes = {
  sm: "h-8 w-8 rounded-lg text-[10px]",
  md: "h-11 w-11 rounded-xl text-xs",
  lg: "h-14 w-14 rounded-2xl text-sm",
}

function getInkColor(hex: string): string {
  const clean = hex.replace("#", "")
  if (clean.length !== 6) return "#ffffff"
  const r = parseInt(clean.slice(0, 2), 16) / 255
  const g = parseInt(clean.slice(2, 4), 16) / 255
  const b = parseInt(clean.slice(4, 6), 16) / 255
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
  return luminance > 0.36 ? "#111827" : "#ffffff"
}

export function TeamLogo({ team, size = "md", className }: Props) {
  const ink = getInkColor(team.primary)

  return (
    <div
      className={cn(
        "relative grid shrink-0 place-items-center font-display font-medium tracking-[0.02em] ring-1 ring-white/15",
        sizes[size],
        className,
      )}
      style={{
        backgroundColor: team.primary,
        color: ink,
      }}
      aria-hidden="true"
    >
      <span>{team.short}</span>
    </div>
  )
}
