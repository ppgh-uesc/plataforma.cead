import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CeadMark } from "@/components/layout/cead-mark";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar ao Portal Público do CEAD
        </Link>
      </div>

      <div className="mx-auto my-8 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <CeadMark className="h-11 w-11" />
          <div>
            <p className="font-serif text-xl font-bold text-navy-950">CEAD</p>
            <p className="text-xs text-slate-600">
              Centro de Estudos do Atlântico e das Diásporas Africanas
            </p>
          </div>
        </div>
        {children}
      </div>

      <p className="text-center text-xs text-slate-500">
        Ambiente protegido • Acesso exclusivo a pesquisadores e colaboradores autorizados
      </p>
    </div>
  );
}
