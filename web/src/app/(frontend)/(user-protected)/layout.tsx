import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { getCurrentPeriod } from "@/backend/services/cycles";
import { myGender } from "@/backend/services/members";
import { hasAppAccess, navFor } from "@/lib/nav";
import { AppProvider } from "@/components/app/shell/AppContext";
import { AppRail, RAIL_COOKIE } from "@/components/app/shell/AppRail";
import { AvatarLoader } from "@/components/app/Avatar";
import { ClientErrorListener } from "@/components/app/ClientErrorListener";

// App shell for every logged-in page with a role. Session and period are loaded here, on the
// server, so the sidebar and header render without a loading flash. (The proxy redirects first;
// these checks are the backstop.)
export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/login");
  const access = session.access;
  if (!hasAppAccess(access)) redirect("/aguardando");

  const [{ cycle, week }, gender] = await Promise.all([getCurrentPeriod(access.cycleId), myGender(access.memberId)]);
  const expanded = (await cookies()).get(RAIL_COOKIE)?.value === "1";

  const value = {
    me: { name: session.user.name || session.user.email, email: session.user.email, image: session.user.image ?? null, roles: access.roles, isAdmin: access.isAdmin, gender },
    nav: navFor(access),
    period: {
      cycle: cycle && { id: cycle.id, code: cycle.code, kind: cycle.kind, status: cycle.status },
      week: week && {
        id: week.id, number: week.number, startsOn: week.startsOn.toISOString(), endsOn: week.endsOn.toISOString(),
        companyTarget: week.companyTarget, atTarget: week.atTarget,
      },
    },
  };

  return (
    <AppProvider value={value}>
      <ClientErrorListener />
      <AvatarLoader>
        <div className="flex min-h-screen">
          <AppRail initialExpanded={expanded} />
          <main className="min-w-0 flex-1 pt-[22px] pr-8 pb-[120px] pl-2">
            <div className="mx-auto flex max-w-[1240px] flex-col gap-[18px]">{children}</div>
          </main>
        </div>
      </AvatarLoader>
    </AppProvider>
  );
}
