import fs from "node:fs/promises";
import path from "node:path";
import type { StorageDownloadResult, StorageProvider, UploadObjectInput } from "../types";

export class LocalStorageProvider implements StorageProvider {
  readonly kind = "local" as const;
  private readonly baseDir: string;

  constructor(baseDir?: string) {
    this.baseDir = path.resolve(
      baseDir ?? process.env.STORAGE_LOCAL_DIR ?? "./storage_local"
    );
  }

  private resolveSafePath(key: string): string {
    const cleanKey = key.replace(/^[/\\]+/, "").replace(/\.\./g, "");
    const target = path.resolve(this.baseDir, cleanKey);
    if (!target.startsWith(this.baseDir + path.sep) && target !== this.baseDir) {
      throw new Error("Caminho de arquivo inválido.");
    }
    return target;
  }

  async upload({ key, body }: UploadObjectInput): Promise<void> {
    const fullPath = this.resolveSafePath(key);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, body);
  }

  async getDownload(key: string): Promise<StorageDownloadResult> {
    const fullPath = this.resolveSafePath(key);
    const buffer = await fs.readFile(fullPath);
    return { mode: "buffer", buffer };
  }

  async delete(key: string): Promise<void> {
    const fullPath = this.resolveSafePath(key);
    await fs.unlink(fullPath).catch(() => undefined);
  }
}
