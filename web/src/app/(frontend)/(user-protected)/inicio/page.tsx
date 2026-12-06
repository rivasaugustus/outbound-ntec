'use client';

import { useState } from "react";
import { firstName, HOME_LABEL, homeRoles, type HomeRole } from "./_utils/inicio";

import { ShieldQuestion } from "lucide-react";
import { EmptyState, Segmented } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { CnHome, GcHome, HunterHome, LoHome } from "./_components";

// Início per role (B6c, prototype screens/inicio.js): the main role's home (LO > CN > GC > Hunter),
// with a switcher for who has more than one.
export default function InicioPage() {
  const { me } = useApp();
  const roles = homeRoles(me.roles, me.isAdmin);
  const [picked, setPicked] = useState<HomeRole | null>(null);
  const role = picked && roles.includes(picked) ? picked : roles[0];
  const title = `Boas-vindas, ${firstName(me.name)}`;
  const switcher = roles.length > 1 ? <Segmented label="Início de qual papel" value={role} onChange={setPicked} options={roles.map((r) => ({ value: r, label: HOME_LABEL[r] }))} /> : undefined;

  if (!role) return <><PageHeader title={title} /><EmptyState icon={ShieldQuestion} title="Você ainda não tem papel neste ciclo" text="Peça ao GC para dar o seu papel em Pessoas e papéis." /></>;
  if (role === "LO") return <LoHome title={title} switcher={switcher} />;
  if (role === "CN") return <CnHome title={title} switcher={switcher} />;
  if (role === "GC") return <GcHome title={title} switcher={switcher} />;
  return <HunterHome title={title} ingressante={!me.roles.includes("HUNTER") && me.roles.includes("INGRESSANTE")} switcher={switcher} />;
}
