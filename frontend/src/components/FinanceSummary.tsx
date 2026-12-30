import type { ReactNode } from "react";
import hills from "@/assets/hills.svg";

export function Landscape() {
  return (
    <img
      alt=""
      src={hills}
      className="pointer-events-none absolute right-0 bottom-0 -z-10 max-h-full w-[48%] object-contain object-right-bottom [mask-image:linear-gradient(to_right,transparent,black_42%)] dark:brightness-125"
    />
  );
}

export function BalanceAmount({ value }: { value: string }) {
  const [whole, fraction] = value.split(".");
  return (
    <p className="my-1 text-[clamp(1.85rem,4vw,2.65rem)] leading-tight font-semibold tracking-[-0.055em] [overflow-wrap:anywhere]">
      {whole}{fraction && <span className="font-normal text-on-surface-variant/80">.{fraction}</span>}
    </p>
  );
}

interface FinanceSummaryProps {
  label: ReactNode;
  value: string;
  caption: ReactNode;
  children: ReactNode;
}

export function FinanceSummary({ label, value, caption, children }: FinanceSummaryProps) {
  return (
    <section className="grid min-w-0 overflow-hidden rounded-[18px] border border-outline-variant/60 bg-surface-container-lowest lg:grid-cols-[1.2fr_1fr]">
      <div className="relative isolate flex min-w-0 flex-col justify-center bg-linear-to-br from-transparent to-emerald-600/5 p-5 sm:px-6 sm:py-5">
        <Landscape />
        <h2 className="text-sm font-medium">{label}</h2>
        <BalanceAmount value={value} />
        <div className="mt-1 text-xs text-on-surface-variant">{caption}</div>
      </div>
      <dl className="my-auto space-y-3 p-5 text-sm tabular-nums sm:px-6 sm:py-5 [&>div]:flex [&>div]:flex-wrap [&>div]:justify-between [&>div]:gap-2 [&_dd]:font-semibold">
        {children}
      </dl>
    </section>
  );
}
