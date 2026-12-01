import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDateBR(dateInput: string | Date | null | undefined, withTime = false): string {
  if (!dateInput) return "—";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export function formatRelativeBR(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "—";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return "agora mesmo";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `há ${diffMinutes} min`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `há ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `há ${diffDays} dia${diffDays > 1 ? "s" : ""}`;
  return formatDateBR(date);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** idx;
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function sanitizeFilename(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, 120);
}

export const CEAD_DEFAULTS = {
  institution_name:
    "CEAD UESC — Centro de Estudos do Atlântico e das Diásporas Africanas",
  short_name: "CEAD UESC",
  tagline:
    "Intensificar pesquisas sobre diáspora e experiências africanas no Atlântico, aproximando esse conhecimento da linguagem escolar e da comunidade em geral.",
  about_summary:
    "O Centro de Estudos do Atlântico e das Diásporas Africanas da Universidade Estadual de Santa Cruz (CEAD) atua no planejamento, gestão, execução e divulgação de atividades de pesquisa, ensino e extensão em História e áreas afins, em conformidade com a Resolução CONSEPE UESC nº 23, de 13 de maio de 2016.",
  history_text:
    "O Grupo de Pesquisa Estudos do Atlântico e da Diáspora Africana (GPEADA), credenciado no CNPq e certificado pela UESC em 2005, propôs a criação do CEAD como desdobramento de suas atividades de pesquisa e extensão. Instituído pela Resolução CONSEPE UESC nº 23/2016, fundamenta-se nas Leis 10.639/03 e 11.645/08.",
  objectives_text:
    "Promover a indissociabilidade entre ensino, pesquisa e extensão; constituir acervos documentais e bibliográficos sobre histórias do Atlântico e diásporas africanas; preservar e divulgar a memória histórica e sociocultural; executar projetos integrados com pós-graduação (PPGH-UESC), iniciação científica, docência e extensão; e desenvolver formação continuada para a Educação Básica e centros de documentação.",
  contact_email: "cead@uesc.br",
  contact_phone: "(73) 3680-5000",
  address:
    "Universidade Estadual de Santa Cruz — Rodovia Jorge Amado, Km 16, Salobrinho, Ilhéus - BA, 45662-900",
};
