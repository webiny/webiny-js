import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Hash of the path, size and timestamps of each file. It reads no file contents, so it is much
 * faster than a content hash. The same files copied to another place have another fingerprint.
 */
export function getFolderFingerprint(folder: string): string | null {
    if (!fs.existsSync(folder)) {
        return null;
    }

    const hash = createHash("sha256");
    const entries = fs.readdirSync(folder, { recursive: true, withFileTypes: true });
    const filePaths = entries
        .filter(entry => !entry.isDirectory())
        .map(entry => path.join(entry.parentPath, entry.name))
        .sort();

    for (const filePath of filePaths) {
        const { size, mtimeMs, ctimeMs } = fs.lstatSync(filePath);
        const relativePath = path.relative(folder, filePath);
        hash.update(`${relativePath}\0${size}\0${mtimeMs}\0${ctimeMs}\n`);
    }

    return hash.digest("hex");
}
