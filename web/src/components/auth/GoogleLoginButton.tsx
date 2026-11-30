'use client'
import { useState } from "react";
import Image from "next/image";
import { LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";

import { isSafeRedirect } from "@/utils";
import { authClient } from "@/lib/auth-client";

/** "Entrar com Google". Server-side rejections (wrong domain) come back as /login?error=... */
function GoogleAuthButton({ callbackUrl = "/inicio" }: { callbackUrl?: string }) {
  const [loading, setLoading] = useState(false);
  const safeCallbackUrl = isSafeRedirect(callbackUrl) ? callbackUrl : "/inicio";

  // signIn.social não lança exceção quando o servidor recusa: devolve { error }.
  const handleClick = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: safeCallbackUrl,
        errorCallbackURL: "/login",
      });
      if (error) {
        console.error("[login] erro ao iniciar login com Google:", error);
        toast.error(`Não foi possível entrar com Google: ${error.message || error.statusText || `erro ${error.status}`}`);
        setLoading(false);
      }
      // sem erro: o navegador já está indo para o Google
    } catch (e) {
      console.error("[login] falha de rede ao iniciar login com Google:", e);
      toast.error("Não foi possível falar com o servidor. Tente de novo.");
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      aria-busy={loading}
      className="flex h-[46px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-white text-[14.5px] font-semibold text-[#1f1f1f] disabled:cursor-wait disabled:opacity-70"
    >
      {loading ? <LoaderCircle className="size-[18px] animate-spin" /> : <Image src="/icons/google-logo.png" alt="" width={18} height={18} />}
      {loading ? "Abrindo o Google…" : "Entrar com Google"}
    </button>
  );
}

export default GoogleAuthButton;
