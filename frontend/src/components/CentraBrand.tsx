import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const WORDMARK = {
  light: "/assets/images/CentraTextDefault_Only.png",
  dark: "/assets/images/CentraTextDark_Only.png",
};

// Crop the mark out of the themed wordmark for compact navigation.
export function CentraMark({ compact, hidden }: { compact?: boolean; hidden?: boolean }) {
  const theme = useUiStore((s) => s.theme);
  return (
    <img
      src={WORDMARK[theme]}
      alt=""
      className={cn(
        "absolute max-w-none object-contain transition-opacity",
        compact ? "size-[110px]" : "size-[150px]",
        hidden && "opacity-0",
      )}
      style={compact ? { left: "-81.3px", top: "-45.2px" } : { left: "-112.5px", top: "-62.9px" }}
    />
  );
}

export function MobileBrand() {
  return (
    <span className="inline-flex items-center gap-1.5 font-bold tracking-[-0.3px] text-slate-950 dark:text-white">
      <span aria-hidden="true" className="relative size-5 shrink-0 overflow-hidden">
        <CentraMark compact />
      </span>
      centra
    </span>
  );
}

interface CentraBrandProps {
  className?: string;
  alt?: string;
  to?: string;
  /** Keep scaled artwork visually centered or anchored to its leading edge. */
  align?: "left" | "center";
  surface?: "light" | "dark";
}

export function CentraBrand({
  className,
  alt = "Centra Budget Manager",
  to,
  align = "left",
  surface,
}: CentraBrandProps) {
  const theme = useUiStore((s) => s.theme);
  const src = WORDMARK[surface ?? theme];

  const img = (
    <span
      className={cn(
        "inline-flex h-14 items-center overflow-visible sm:h-16",
        align === "left" && "-ml-3",
        !surface && "brightness-0 dark:invert",
        className,
      )}
    >
      <img
        src={src}
        alt={alt}
        className={cn(
          "w-auto max-w-none object-contain object-left shrink-0",
          "h-10 scale-[2.8] sm:scale-[3.1]",
          align === "center" ? "origin-center" : "origin-left",
        )}
      />
    </span>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="inline-flex items-center overflow-visible focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-lg"
      >
        {img}
      </Link>
    );
  }

  return img;
}
