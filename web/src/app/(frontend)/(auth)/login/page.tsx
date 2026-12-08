import { CircleAlert } from "lucide-react";

import { getAllowedEmailDomain } from "@/lib/auth/allowed-domain";
import GoogleAuthButton from "@/components/auth/GoogleLoginButton";
import { Banner } from "@/components/app/Banner";
import { Mascot } from "@/components/app/Mascot";

type Props = { searchParams: Promise<{ error?: string; error_description?: string }> };

/** Message for an error code that came back from the Google callback. */
function loginError(error: string | undefined, description: string | undefined, domain: string): string | null {
  if (!error) return null;
  if (description) return description;
  if (error === "access_denied") return "O login com Google foi cancelado.";
  return `Não foi possível entrar. Use um e-mail @${domain} e tente de novo.`;
}

export default async function LoginPage({ searchParams }: Props) {
  const { error, error_description } = await searchParams;
  const domain = getAllowedEmailDomain();
  const message = loginError(error, error_description, domain);

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="grid w-[min(980px,100%)] gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section className="panel flex flex-col justify-between gap-6 p-8">
          <div className="flex items-center gap-3">
            <Mascot size={48} face />
            <div>
              <b className="text-[17px] text-heading">Outbound NTec</b>
              <div className="text-[13px] text-muted-foreground">Núcleo de Tecnologia e Inovação · Poli Júnior</div>
            </div>
          </div>
          <div className="flex flex-col gap-2.5">
            <h1 className="text-[34px] leading-10">Da conexão à AT,<br />um toque por vez.</h1>
            <p className="max-w-[440px] text-[15px] leading-[22px] text-muted-foreground">
              Cadência do dia, conversas e as ATs da semana, num lugar só.
            </p>
          </div>
        </section>

        <section className="panel flex flex-col justify-center gap-5 p-8">
          <div>
            <h1>Entrar</h1>
            <p className="mt-1.5 text-muted-foreground">Entre com seu e-mail @{domain}</p>
          </div>
          {message && <Banner tone="danger" icon={<CircleAlert />}>{message}</Banner>}
          <GoogleAuthButton />
          <p className="text-xs text-subtle">Não há senha nem cadastro. O acesso de cada ciclo é liberado pelo GC.</p>
        </section>
      </div>
    </main>
  );
}
