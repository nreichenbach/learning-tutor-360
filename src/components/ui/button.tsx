import type { ComponentProps } from "react";
import { cva } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

const buttonVariants = cva("inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50", {
  variants: {
    variant: {
      default: "bg-primary text-white hover:bg-[#096871]",
      outline: "border border-line bg-white text-ink hover:bg-surface",
      ghost: "text-primary hover:bg-surface",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Button({ className, variant, type = "button", ...props }:
  ComponentProps<"button"> & { variant?: "default" | "outline" | "ghost" }) {
  return <button className={twMerge(clsx(buttonVariants({ variant }), className))} type={type} {...props} />;
}
