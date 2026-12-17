import { cn, formatINR } from "@/lib/format";

/** Indian-grouped rupee price in the display serif with lining, tabular figures. */
export function Price({ value, className }: { value: number; className?: string }) {
  return <span className={cn("price", className)}>{formatINR(value)}</span>;
}
