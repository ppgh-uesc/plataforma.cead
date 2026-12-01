import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStorageProvider } from "@/lib/storage/provider";

const PREVIEWABLE_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png"]);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getCurrentSessionProfile();
    if (!ctx || ctx.profile.status !== "approved") {
      return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    }

    const { id } = await context.params;
    const inlineRequested = request.nextUrl.searchParams.get("inline") === "1";

    const supabase = await createSupabaseServerClient();
    const { data: doc, error } = await supabase
      .from("documents")
      .select("*")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();

    if (error || !doc) {
      return NextResponse.json(
        { error: "Documento não encontrado ou sem permissão de acesso." },
        { status: 404 }
      );
    }

    const allowInline = inlineRequested && PREVIEWABLE_EXTENSIONS.has(doc.extension);
    const provider = getStorageProvider(doc.storage_provider);
    const result = await provider.getDownload(
      doc.storage_key,
      doc.original_filename,
      allowInline
    );

    if (result.mode === "redirect" && result.signedUrl) {
      const res = NextResponse.redirect(result.signedUrl);
      res.headers.set("Cache-Control", "private, no-store");
      return res;
    }

    if (result.mode === "buffer" && result.buffer) {
      const disposition = allowInline
        ? `inline; filename="${doc.original_filename}"`
        : `attachment; filename="${doc.original_filename}"`;

      return new NextResponse(new Uint8Array(result.buffer), {
        status: 200,
        headers: {
          "Content-Type": doc.mime_type,
          "Content-Disposition": disposition,
          "Content-Length": String(result.buffer.length),
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      });
    }

    return NextResponse.json({ error: "Arquivo indisponível." }, { status: 404 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Falha ao recuperar documento." },
      { status: 500 }
    );
  }
}
