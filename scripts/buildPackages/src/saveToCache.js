import fs from "node:fs";
import path from "node:path";
import { hashFolder } from "@webiny/stdlib/node";

// `fs.copy` from `fs-extra` and `fs.cpSync` both need more CPU time for many small files.
const copyFolder = (from, to) => {
    fs.mkdirSync(to, { recursive: true });

    const entries = fs.readdirSync(from, { withFileTypes: true });
    for (const entry of entries) {
        const source = path.join(from, entry.name);
        const target = path.join(to, entry.name);

        if (entry.isDirectory()) {
            copyFolder(source, target);
            continue;
        }

        // Copy-on-write where the file system supports it, and a normal copy elsewhere.
        fs.copyFileSync(source, target, fs.constants.COPYFILE_FICLONE);
    }
};

/**
 * Replaces the cached build of a package and records its content hash, so that a later
 * build can skip the cache→dist copy by hashing `dist` alone.
 */
export const saveToCache = ({ buildFolder, cacheFolder, hashFile }) => {
    fs.rmSync(cacheFolder, { recursive: true, force: true });
    copyFolder(buildFolder, cacheFolder);

    const { hash } = hashFolder(buildFolder, { excludeFiles: [".webiny-build-hash"] });
    fs.writeFileSync(hashFile, hash);
};
