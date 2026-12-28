import fs from "node:fs";
import path from "node:path";
import { hashFolder } from "@webiny/stdlib/node";

// Reads and writes the content instead of calling `fs.copyFile`. On XFS, `fs.copyFile` shares
// disk blocks between the two files, so Linux first writes the source to disk. For a `dist` that
// was built a moment ago, this takes about 1 ms per file.
const copyFolder = (from: string, to: string) => {
    fs.mkdirSync(to, { recursive: true });

    const entries = fs.readdirSync(from, { withFileTypes: true });
    for (const entry of entries) {
        const source = path.join(from, entry.name);
        const target = path.join(to, entry.name);

        if (entry.isDirectory()) {
            copyFolder(source, target);
            continue;
        }

        const content = fs.readFileSync(source);
        const { mode } = fs.statSync(source);
        fs.writeFileSync(target, content, { mode });
    }
};

export interface SaveToCacheParams {
    buildFolder: string;
    cacheFolder: string;
    hashFile: string;
}

/**
 * Replaces the cached build of a package and records its content hash, so that a later
 * build can skip the cache→dist copy by hashing `dist` alone.
 */
export const saveToCache = ({ buildFolder, cacheFolder, hashFile }: SaveToCacheParams) => {
    fs.rmSync(cacheFolder, { recursive: true, force: true });
    copyFolder(buildFolder, cacheFolder);

    const { hash } = hashFolder(buildFolder, { excludeFiles: [".webiny-build-hash"] });
    fs.writeFileSync(hashFile, hash);
};
