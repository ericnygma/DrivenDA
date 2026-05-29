export const drivenTokens = {
  color: {
    bg: "#0F1216",
    panel: "#171B21",
    panel2: "#1E232B",
    panel3: "#242A33",
    line: "#2A313B",
    line2: "#374050",
    muted: "#8A93A0",
    dim: "#5C6470",
    ink: "#E7EBF0",
    inkSoft: "#C7CCD4",
    amber: "#F2A23C",
    amberLt: "#FFC97A",
    amberDk: "#A8701E",
    teal: "#5BBFB4",
    red: "#E26D5C",
    green: "#74C28A",
    purple: "#A28BD9"
  },
  font: {
    mono: "\"IBM Plex Mono\", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    sans: "\"IBM Plex Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
  },
  radius: {
    xs: "3px",
    sm: "4px",
    md: "6px"
  }
} as const;

export type DrivenTone =
  | "amber"
  | "teal"
  | "red"
  | "green"
  | "purple"
  | "dim"
  | "muted"
  | "ink";

export function toneColor(tone: DrivenTone = "muted"): string {
  return drivenTokens.color[tone];
}

export function clsx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
