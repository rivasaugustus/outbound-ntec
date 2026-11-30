import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Variants from the approved prototype (.btn-*): pill buttons, 36px tall by default.
const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-[7px] whitespace-nowrap rounded-full border border-transparent font-semibold transition-[background,border-color,color,transform] duration-150 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-[3px] focus-visible:ring-ntec-text/50",
  {
    variants: {
      variant: {
        default: "bg-ntec text-white hover:enabled:bg-ntec-hover",
        light: "bg-light-pill text-on-light hover:enabled:bg-white",
        secondary: "bg-chip text-heading hover:enabled:bg-chip-strong",
        outline: "border-line-strong bg-transparent text-heading hover:enabled:bg-chip",
        ghost: "bg-transparent text-fg hover:enabled:bg-chip",
        destructive: "bg-danger text-[#160304] hover:enabled:brightness-110",
        "danger-ghost": "bg-transparent text-danger-text hover:enabled:bg-danger-soft",
        wa: "bg-chip text-wa hover:enabled:bg-[rgba(52,211,193,.22)]",
        done: "bg-ok-soft text-ok",
        link: "h-auto rounded-none p-0 text-ntec-text underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 text-[13.5px]",
        sm: "h-[30px] px-3 text-[12.5px]",
        lg: "h-[42px] px-5 text-sm",
        icon: "size-9",
        "icon-sm": "size-[30px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
