import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const variants = {
  default: "bg-primary text-on-primary shadow-sm dark:bg-[#006b52] dark:text-white",
  destructive: "bg-error text-on-error hover:bg-error/90",
  outline: "border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface",
};

type ButtonProps = ComponentProps<"button"> & { variant?: keyof typeof variants };

export function Button({ className, variant = "default", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-[background-color,border-color,color,opacity,transform] duration-200 ease-out hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-50 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        variants[variant],
        "h-11 md:pointer-fine:h-9 px-4 py-1.5",
        className,
      )}
      {...props}
    />
  );
}
