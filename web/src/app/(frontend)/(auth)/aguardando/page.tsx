import { headers } from "next/headers";
import { Lock } from "lucide-react";

import { auth } from "@/auth";
import { getPeopleAdminNames } from "@/backend/services/auth";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Banner } from "@/components/app/Banner";
import { Avatar } from "@/components/app/Avatar";
import { Mascot } from "@/components/app/Mascot";

// Logged in but no role in the cycle (the proxy only lets these people in here).
export default async function AguardandoPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const name = session?.user.name || session?.user.email || "";
  const admins = await getPeopleAdminNames();
  const contact = admins.length ? `Fale com o GC ou o LO (${admins.join(", ")}).` : "Fale com o GC ou o LO do núcleo.";

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <section className="panel flex w-[min(520px,100%)] flex-col items-start gap-[18px] p-8">
        <Mascot size={96} />
        <div>
          <h1>Quase lá.</h1>
          <p className="mt-1.5 text-muted-foreground">Seu login funcionou, mas falta o GC ou o LO liberar seu papel no ciclo.</p>
        </div>
        <div className="flex w-full items-center gap-3 rounded-card bg-raised p-3.5">
          <Avatar src={session?.user.image} name={name} size="lg" />
          <div className="min-w-0">
            <b className="text-heading">{session?.user.name}</b>
            <div className="truncate text-[13px] text-muted-foreground">{session?.user.email}</div>
          </div>
        </div>
        <Banner tone="info" icon={<Lock />} className="w-full">
          <b>Seu acesso ainda não foi liberado.</b> {contact}
        </Banner>
        <LogoutButton className="bg-light-pill text-on-light hover:bg-white" />
      </section>
    </main>
  );
}
