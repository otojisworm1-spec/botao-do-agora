import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { COMPANY } from "@/lib/company";

/** Rodapé das páginas públicas: aviso de saúde, contato e links. */
export function SiteFooter() {
  return (
    <footer className="border-t border-[#E2EEE7]">
      <div className="mx-auto max-w-5xl space-y-3 px-6 py-10 text-sm leading-relaxed text-[#5A6B70]">
        <p>
          O {COMPANY.productName} é um apoio para o bem-estar e não substitui acompanhamento
          profissional de saúde. Em caso de emergência, procure ajuda imediata ou ligue para o CVV,
          no 188.
        </p>
        <nav aria-label="Informações" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link to="/suporte" className="font-semibold text-[#0B5E3A] underline">
            Suporte
          </Link>
          <Link to="/privacidade" className="font-semibold text-[#0B5E3A] underline">
            Política de privacidade
          </Link>
          <Link to="/termos" className="font-semibold text-[#0B5E3A] underline">
            Termos de uso
          </Link>
        </nav>
        <p>
          Produto licenciado por {COMPANY.legalName} — CNPJ {COMPANY.cnpj}.
        </p>
      </div>
    </footer>
  );
}

/** Moldura simples para páginas de texto: cabeçalho, conteúdo legível e rodapé. */
export function SitePage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-white text-[#1E3338]">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <Link to="/" className="flex items-center gap-2 font-bold text-[#0B5E3A]">
          <img src="/favicon.png" alt="" width={32} height={32} className="h-8 w-8" />
          {COMPANY.productName}
        </Link>
        <Link
          to="/login"
          className="rounded-full px-4 py-2 text-base font-semibold text-[#0B5E3A] underline-offset-4 hover:underline"
        >
          Entrar
        </Link>
      </header>
      <main className="site-prose mx-auto max-w-2xl px-6 pb-20 pt-6">
        <h1>{title}</h1>
        {intro}
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
