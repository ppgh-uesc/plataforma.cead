import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PRIVATE_PREFIXES = [
  "/dashboard",
  "/forum",
  "/mensagens",
  "/documentos",
  "/grupos",
  "/perfil",
  "/admin",
];

const ADMIN_ONLY_PREFIXES = [
  "/admin/usuarios",
  "/admin/conteudo",
  "/admin/atlas",
  "/admin/auditoria",
  "/admin/armazenamento",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PRIVATE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isWaitingPage = pathname.startsWith("/aguardando-aprovacao");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    if (isProtected) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("erro", "supabase-nao-configurado");
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && (isProtected || isWaitingPage)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && isProtected) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("status, role:roles(slug)")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.status !== "approved") {
      const url = request.nextUrl.clone();
      url.pathname = "/aguardando-aprovacao";
      return NextResponse.redirect(url);
    }

    const roleObj = Array.isArray(profile.role) ? profile.role[0] : profile.role;
    const roleSlug = roleObj?.slug ?? "usuario";

    if (pathname.startsWith("/admin")) {
      if (roleSlug === "usuario") {
        const url = request.nextUrl.clone();
        url.pathname = "/dashboard";
        return NextResponse.redirect(url);
      }
      const isAdminOnly = ADMIN_ONLY_PREFIXES.some((p) => pathname.startsWith(p));
      if (isAdminOnly && roleSlug !== "administrador") {
        const url = request.nextUrl.clone();
        url.pathname = "/admin";
        return NextResponse.redirect(url);
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
