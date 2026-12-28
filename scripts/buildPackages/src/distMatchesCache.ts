import fs from "node:fs";
import { getBuildOutputFolder } from "./getBuildOutputFolder";
import { getStoredHashPath } from "./getStoredHashPath";
import { hashBuildOutput } from "./hashBuildOutput";
import type { Package } from "./types";

function readStoredHash(pkg: Package): string | null {
    const hashFile = getStoredHashPath(pkg);

    try {
        const content = fs.readFileSync(hashFile, "utf8");
        return content.trim();
    } catch {
        return null;
    }
}

export async function distMatchesCache(pkg: Package): Promise<boolean> {
    const storedHash = readStoredHash(pkg);
    if (!storedHash) {
        return false;
    }

    const buildFolder = getBuildOutputFolder(pkg);
    const distHash = await hashBuildOutput(buildFolder);

    return distHash === storedHash;
}
