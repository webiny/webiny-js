import fs from "node:fs";
import path from "node:path";
import { writeFolderHash } from "./writeFolderHash.ts";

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

        // Not `fs.copyFile`: on XFS it takes about 1 ms for each file that was just built.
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

export const saveToCache = async ({ buildFolder, cacheFolder, hashFile }: SaveToCacheParams) => {
    fs.rmSync(cacheFolder, { recursive: true, force: true });
    copyFolder(buildFolder, cacheFolder);
    await writeFolderHash(buildFolder, hashFile);
};
