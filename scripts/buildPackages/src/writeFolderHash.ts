import fs from "node:fs";
import path from "node:path";
import { hashBuildOutput } from "./hashBuildOutput.ts";

export async function writeFolderHash(folder: string, hashFile: string): Promise<void> {
    const hash = await hashBuildOutput(folder);
    if (!hash) {
        return;
    }

    const parentFolder = path.dirname(hashFile);
    fs.mkdirSync(parentFolder, { recursive: true });
    fs.writeFileSync(hashFile, hash);
}
