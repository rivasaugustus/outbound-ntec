'use client';

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogOut } from "lucide-react";
import toast from "react-hot-toast";

import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

/** "Sair": a button (not a link) so nothing can prefetch it and sign the person out by accident. */
export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const signOut = async () => {
    setLoading(true);
    const { error } = await authClient.signOut();
    if (error) {
      toast.error("Não foi possível sair. Tente de novo.");
      setLoading(false);
      return;
    }
    router.replace("/login");
    router.refresh(); // drop cached server components of the old session
  };
  return (
    <button type="button" onClick={signOut} disabled={loading} className={cn("inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold disabled:opacity-60", className)}>
      {loading ? <LoaderCircle className="size-4 animate-spin" /> : <LogOut className="size-4" />} Sair
    </button>
  );
}
