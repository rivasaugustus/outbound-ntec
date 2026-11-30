import { BookOpen, CalendarCheck, House, LayoutDashboard, MessagesSquare, RotateCcw, Send, ShieldCheck, SlidersHorizontal, Users, type LucideIcon } from "lucide-react";
import type { IconName } from "@/lib/nav";

export const NAV_ICONS: Record<IconName, LucideIcon> = {
  house: House,
  send: Send,
  "rotate-ccw": RotateCcw,
  "messages-square": MessagesSquare,
  users: Users,
  "calendar-check": CalendarCheck,
  "layout-dashboard": LayoutDashboard,
  "book-open": BookOpen,
  "sliders-horizontal": SlidersHorizontal,
  "shield-check": ShieldCheck,
};
