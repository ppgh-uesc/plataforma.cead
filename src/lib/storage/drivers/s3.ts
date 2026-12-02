import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { sanitizeContentDispositionFilename } from "@/lib/security/url-guard";
import type { StorageDownloadResult, StorageProvider, UploadObjectInput } from "../types";

/**
 * Driver S3 compatível com Backblaze B2 (10 GB grátis sem cartão),
 * MinIO self-hosted e Cloudflare R2.
 */
export class S3StorageProvider implements StorageProvider {
  readonly kind = "s3" as const;
  private readonly client: S3Client;
  readonly bucket: string;

  constructor() {
    const endpoint = process.env.STORAGE_S3_ENDPOINT?.trim();
    const region = process.env.STORAGE_S3_REGION?.trim() || "auto";
    const bucket = process.env.STORAGE_S3_BUCKET?.trim();
    const accessKeyId = process.env.STORAGE_S3_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.STORAGE_S3_SECRET_ACCESS_KEY?.trim();

    if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
      throw new Error("Credenciais S3 (STORAGE_S3_*) incompletas no ambiente.");
    }

    this.bucket = bucket;
    this.client = new S3Client({
      endpoint,
      region,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }

  async upload({ key, body, contentType }: UploadObjectInput): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      })
    );
  }

  async createSignedPutUpload(key: string, contentType: string): Promise<string> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
      }),
      { expiresIn: 300 }
    );
  }

  async readHeaderBytes(key: string, length = 32): Promise<Buffer> {
    const res = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Range: `bytes=0-${Math.max(7, length - 1)}`,
      })
    );
    if (!res.Body) {
      throw new Error("Arquivo enviado não encontrado no armazenamento S3.");
    }
    const bytes = await res.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  async getDownload(
    key: string,
    filename: string,
    inline: boolean
  ): Promise<StorageDownloadResult> {
    const safeName = sanitizeContentDispositionFilename(filename, "arquivo");
    const disposition = inline
      ? `inline; filename="${safeName}"`
      : `attachment; filename="${safeName}"`;

    const signedUrl = await getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentDisposition: disposition,
      }),
      { expiresIn: 90 }
    );

    return { mode: "redirect", signedUrl };
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      })
    );
  }
}
