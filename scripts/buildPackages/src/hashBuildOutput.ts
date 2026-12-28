import fs from "node:fs";
import { hashFolderAsync } from "@webiny/stdlib/node";

export async function hashBuildOutput(folder: string): Promise<string | null> {
    if (!fs.existsSync(folder)) {
        return null;
    }

    try {
        const { hash } = await hashFolderAsync(folder, { excludeFiles: [".webiny-build-hash"] });
        return hash;
    } catch {
        return null;
    }
}
