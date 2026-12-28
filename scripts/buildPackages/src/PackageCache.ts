import fs from "node:fs";
import path from "node:path";
import { copyFolder } from "./copyFolder.ts";
import { hashBuildOutput } from "./hashBuildOutput.ts";

export interface PackageCachePaths {
    buildFolder: string;
    cacheFolder: string;
    hashFile: string;
}

export class PackageCache {
    private readonly paths: PackageCachePaths;

    constructor(paths: PackageCachePaths) {
        this.paths = paths;
    }

    exists(): boolean {
        return fs.existsSync(this.paths.cacheFolder);
    }

    async matchesBuildFolder(): Promise<boolean> {
        const storedHash = this.readHash();
        if (!storedHash) {
            return false;
        }

        const buildHash = await hashBuildOutput(this.paths.buildFolder);
        return buildHash === storedHash;
    }

    async save(): Promise<void> {
        const { buildFolder, cacheFolder } = this.paths;

        fs.rmSync(cacheFolder, { recursive: true, force: true });
        copyFolder(buildFolder, cacheFolder);
        await this.writeHash();
    }

    async restore(): Promise<void> {
        const { buildFolder, cacheFolder } = this.paths;

        this.emptyBuildFolder();
        copyFolder(cacheFolder, buildFolder);
        await this.writeHash();
    }

    // The folder itself has to stay, because `node_modules/@webiny/*` links to it.
    private emptyBuildFolder() {
        const { buildFolder } = this.paths;
        if (!fs.existsSync(buildFolder)) {
            return;
        }

        for (const name of fs.readdirSync(buildFolder)) {
            const entryPath = path.join(buildFolder, name);
            fs.rmSync(entryPath, { recursive: true, force: true });
        }
    }

    private readHash(): string | null {
        try {
            const content = fs.readFileSync(this.paths.hashFile, "utf8");
            return content.trim();
        } catch {
            return null;
        }
    }

    private async writeHash(): Promise<void> {
        const { buildFolder, hashFile } = this.paths;

        const hash = await hashBuildOutput(buildFolder);
        if (!hash) {
            return;
        }

        const parentFolder = path.dirname(hashFile);
        fs.mkdirSync(parentFolder, { recursive: true });
        fs.writeFileSync(hashFile, hash);
    }
}
