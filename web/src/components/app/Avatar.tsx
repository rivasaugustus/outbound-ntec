'use client';

import { createContext, useContext, useState, type ReactNode } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { AVATAR_SIZE, Initials } from "./Initials";

// B1c: each person's photo is their PJ Google account photo (user.image, refreshed at every login).
// No photo, not logged in yet, or the image fails → the initials, same size and colors.

type Urls = Record<string, string>;
const AvatarCtx = createContext<Urls>({});

/** Photos by member id (the gallery passes samples; the app loads them with AvatarLoader). */
export function AvatarProvider({ urls, children }: { urls: Urls; children: ReactNode }) {
  return <AvatarCtx.Provider value={urls}>{children}</AvatarCtx.Provider>;
}

/** App shell: loads `GET /api/members/avatars` once (SWR cache). */
export function AvatarLoader({ children }: { children: ReactNode }) {
  const { data } = useSWR<Urls>("/api/members/avatars", fetcher, { revalidateOnFocus: false });
  return <AvatarProvider urls={data ?? {}}>{children}</AvatarProvider>;
}

/** The photo to show: an explicit `src` (own session photo), else the member's, else none. */
export function avatarUrl(urls: Urls, memberId?: string | null, src?: string | null): string | null {
  return src || (memberId ? urls[memberId] : undefined) || null;
}

type Props = { name: string; memberId?: string | null; src?: string | null; size?: "md" | "lg"; className?: string };

export function Avatar({ name, memberId, src, size = "md", className }: Props) {
  const url = avatarUrl(useContext(AvatarCtx), memberId, src);
  const [failed, setFailed] = useState<string | null>(null);
  if (!url || failed === url) return <Initials name={name} size={size} className={className} />;
  const px = size === "lg" ? 38 : 26;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Google avatar URLs: plain <img>, no next/image remote config
    <img
      src={url}
      alt=""
      aria-hidden
      width={px}
      height={px}
      loading="lazy"
      referrerPolicy="no-referrer" // Google avatar URLs can refuse requests with a referrer
      onError={() => setFailed(url)}
      // an image that failed before hydration never fires onError
      ref={(el) => { if (el?.complete && el.naturalWidth === 0) setFailed(url); }}
      data-avatar="photo"
      className={cn("inline-block shrink-0 rounded-full bg-raised object-cover", AVATAR_SIZE[size], className)}
    />
  );
}
