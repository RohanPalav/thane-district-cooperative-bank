import { createReadStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { storageDir } from "../../config/env.js";

/** Replace this implementation to move files to approved object storage; callers use only these methods. */
export interface StorageProvider {
  put(key: string, content: Buffer): Promise<void>;
  exists(key: string): Promise<boolean>;
  read(key: string): NodeJS.ReadableStream;
}

class LocalStorage implements StorageProvider {
  constructor(private root: string) {}
  private resolve(key: string) {
    const full = path.resolve(this.root, key);
    if (!full.startsWith(this.root + path.sep)) throw new Error("Invalid storage key");
    return full;
  }
  async put(key: string, content: Buffer) {
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content, { flag: "wx" });
  }
  async exists(key: string) {
    return stat(this.resolve(key)).then((s) => s.isFile()).catch(() => false);
  }
  read(key: string) {
    return createReadStream(this.resolve(key));
  }
}

export const storage: StorageProvider = new LocalStorage(storageDir);
