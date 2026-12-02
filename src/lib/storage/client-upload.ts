"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { DocumentRecord } from "@/types/database";

export interface ClientUploadInput {
  file: File;
  title?: string;
  description?: string;
  categoryId?: string | null;
  groupId?: string | null;
  accessScope?: "all_members" | "group_only" | "restricted";
  forumTopicId?: string | null;
  forumPostId?: string | null;
}

export async function uploadDocumentFile(
  input: ClientUploadInput
): Promise<{ ok: true; document: DocumentRecord } | { ok: false; error: string }> {
  const title = input.title?.trim() || input.file.name;
  const description = input.description?.trim() ?? "";
  const accessScope = input.accessScope ?? (input.groupId ? "group_only" : "all_members");

  try {
    const prepRes = await fetch("/api/documents/prepare-upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: input.file.name,
        mimeType: input.file.type,
        sizeBytes: input.file.size,
        access_scope: accessScope,
        group_id: input.groupId ?? null,
      }),
    });

    const prepJson = await prepRes.json().catch(() => null);
    if (!prepRes.ok) {
      return {
        ok: false,
        error: prepJson?.error ?? "Não foi possível preparar o envio do arquivo.",
      };
    }

    if (prepJson?.mode === "s3_signed" || prepJson?.mode === "signed") {
      if (prepJson.mode === "s3_signed") {
        const putRes = await fetch(prepJson.signedUrl, {
          method: "PUT",
          headers: {
            "Content-Type": prepJson.mimeType || input.file.type || "application/octet-stream",
          },
          body: input.file,
        });

        if (!putRes.ok) {
          return {
            ok: false,
            error: `Falha ao enviar arquivo ao armazenamento S3 (HTTP ${putRes.status}). Verifique o CORS do bucket.`,
          };
        }
      } else {
        const supabase = getSupabaseBrowserClient();
        const { error: uploadError } = await supabase.storage
          .from(prepJson.bucket)
          .uploadToSignedUrl(prepJson.path, prepJson.token, input.file, {
            contentType: prepJson.mimeType || input.file.type || "application/octet-stream",
          });

        if (uploadError) {
          return {
            ok: false,
            error: `Falha ao enviar arquivo ao armazenamento: ${uploadError.message}`,
          };
        }
      }

      const finRes = await fetch("/api/documents/finalize-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storageKey: prepJson.storageKey,
          filename: input.file.name,
          mimeType: input.file.type,
          sizeBytes: input.file.size,
          title,
          description,
          category_id: input.categoryId ?? null,
          group_id: input.groupId ?? null,
          access_scope: accessScope,
          forum_topic_id: input.forumTopicId ?? null,
          forum_post_id: input.forumPostId ?? null,
        }),
      });

      const finJson = await finRes.json().catch(() => null);
      if (!finRes.ok || !finJson?.document) {
        return {
          ok: false,
          error: finJson?.error ?? "Falha ao registrar metadados do arquivo.",
        };
      }

      return { ok: true, document: finJson.document as DocumentRecord };
    }

    // Fallback para driver local ou S3
    const fd = new FormData();
    fd.append("file", input.file);
    fd.append("title", title);
    fd.append("description", description);
    fd.append("access_scope", accessScope);
    if (input.categoryId) fd.append("category_id", input.categoryId);
    if (input.groupId) fd.append("group_id", input.groupId);
    if (input.forumTopicId) fd.append("forum_topic_id", input.forumTopicId);
    if (input.forumPostId) fd.append("forum_post_id", input.forumPostId);

    const res = await fetch("/api/documents/upload", {
      method: "POST",
      body: fd,
    });

    if (res.status === 413) {
      return {
        ok: false,
        error: "Arquivo acima do limite aceito pela rota direta (4,5 MB). Configure o driver Supabase para envios até 20 MB.",
      };
    }

    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.document) {
      return {
        ok: false,
        error: json?.error ?? "Não foi possível enviar o arquivo.",
      };
    }

    return { ok: true, document: json.document as DocumentRecord };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Erro de conexão ao enviar o arquivo.",
    };
  }
}
