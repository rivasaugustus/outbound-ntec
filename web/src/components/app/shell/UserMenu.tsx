'use client';

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { api } from "@/lib/api-client";
import { Segmented } from "@/components/app/ui/tabs";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Avatar } from "@/components/app/Avatar";
import { ROLE_LABELS } from "@/lib/role-labels";
import { useApp } from "./AppContext";

type Spot = { left: number; bottom: number };

/**
 * Account button at the bottom of the rail: name, roles and "Sair".
 * The panel is portaled to <body> with a fixed position: the rail scrolls (overflow hidden on x),
 * so a panel positioned inside it was clipped and looked like it was behind the page.
 */
export function UserMenu({ expanded }: { expanded: boolean }) {
  const { me, period } = useApp();
  const [spot, setSpot] = useState<Spot | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = spot !== null;
  const router = useRouter();
  // SEM_ARTIGO renders as "consultor", so it shows as that; the local value answers at once
  const [gender, setGender] = useState<"MASCULINO" | "FEMININO">(me.gender === "FEMININO" ? "FEMININO" : "MASCULINO");
  const roles = me.roles.length ? me.roles.map((r) => ROLE_LABELS[r]).join(" · ") : me.isAdmin ? "Admin" : "";

  const toggle = () => {
    if (open) return setSpot(null);
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) setSpot({ left: rect.right + 12, bottom: Math.max(8, window.innerHeight - rect.bottom) });
  };

  const pickGender = async (g: "MASCULINO" | "FEMININO") => {
    if (g === gender) return;
    const before = gender;
    setGender(g);
    try {
      await api.patch("/api/members/me", { gender: g });
      toast.success(`Salvo: nas mensagens você aparece como ${g === "FEMININO" ? "consultora" : "consultor"}.`);
      router.refresh();
    } catch (e) {
      setGender(before);
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  };

  useEffect(() => {
    if (!open) return;
    const inside = (t: EventTarget | null) => !!t && (buttonRef.current?.contains(t as Node) || menuRef.current?.contains(t as Node));
    const onDown = (e: MouseEvent) => { if (!inside(e.target)) setSpot(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSpot(null); };
    const onResize = () => setSpot(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={`${me.name}: menu da conta`}
        className="flex cursor-pointer items-center gap-2.5 rounded-full text-left"
      >
        <Avatar src={me.image} name={me.name} size="lg" />
        {expanded && (
          <span className="min-w-0 leading-4">
            <b className="block truncate text-[13px] text-heading">{me.name}</b>
            <span className="block truncate text-xs text-subtle">{roles}</span>
          </span>
        )}
      </button>
      {spot && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={{ left: spot.left, bottom: spot.bottom }}
          className="fixed z-50 w-64 rounded-card border border-line bg-panel p-3 shadow-pop"
        >
          <b className="block text-heading">{me.name}</b>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{me.email}</p>
          {roles && <p className="mt-1 text-xs text-subtle">{roles}{period.cycle ? ` no ciclo ${period.cycle.code}` : ""}</p>}
          {me.gender !== null && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs text-subtle">Nas mensagens, você é</p>
              <Segmented
                label="Gênero nas mensagens"
                value={gender}
                onChange={pickGender}
                options={[{ value: "MASCULINO", label: "consultor" }, { value: "FEMININO", label: "consultora" }]}
              />
            </div>
          )}
          <LogoutButton className="mt-3 w-full justify-start bg-chip text-heading hover:bg-chip-strong" />
        </div>,
        document.body
      )}
    </div>
  );
}
