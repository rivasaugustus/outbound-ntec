'use client'
import { useState, type ButtonHTMLAttributes } from "react";
import clsx from "clsx";
import Image from "next/image";
import toast from "react-hot-toast";

import { isSafeRedirect } from "@/utils";
import { authClient } from "@/lib/auth-client";

interface GoogleAuthButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  className?: string;
  text?: string;
  callbackUrl?: string;
};

function GoogleAuthButton({ className, text, callbackUrl = "/inicio", disabled, ...props }: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);
  const safeCallbackUrl = isSafeRedirect(callbackUrl) ? callbackUrl : "/";

  // signIn.social não lança exceção quando o servidor recusa: devolve { error }.
  // Antes o erro era ignorado e o botão "não fazia nada".
  const handleClick = async () => {
    if (disabled || loading) return;
    setLoading(true);
    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: safeCallbackUrl,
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
    <div className={clsx("w-full flex-1", className)}>
      <button
        type="button"
        className="login-button tracking-4"
        disabled={disabled || loading}
        aria-busy={loading}
        onClick={handleClick}
        {...props}
      >
        <Image src="/icons/google-logo.png" alt="" width={24} height={24} style={{ width: 24, height: "auto" }} />
        {loading ? "Abrindo o Google…" : text}
      </button>
    </div>
  );
}

export default GoogleAuthButton;
