import Link from "next/link";
import Image from "next/image";

export default function NotFound() {
  return (
    <main className="min-h-screen grid place-items-center p-6">
      <section className="panel flex w-[min(520px,100%)] flex-col items-start gap-4 p-8">
        <Image src="/assets/mascote.png" alt="" width={84} height={90} className="px-art" />
        <div>
          <h1>Página não encontrada</h1>
          <p className="mt-1.5 text-muted-foreground">O endereço não existe ou mudou de lugar.</p>
        </div>
        <Link href="/inicio" className="inline-flex h-9 items-center rounded-full bg-light-pill px-4 text-[13.5px] font-semibold text-on-light hover:bg-white">
          Voltar ao início
        </Link>
      </section>
    </main>
  );
}
