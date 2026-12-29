import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { copyFolder } from "./copyFolder.ts";
import { hashBuildOutput } from "./hashBuildOutput.ts";

export interface PackageCachePaths {
    buildFolder: string;
    cacheFolder: string;
    hashFile: string;
    fingerprintFile: string;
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
        const { buildFolder, hashFile, fingerprintFile } = this.paths;

        const storedHash = PackageCache.readFile(hashFile);
        if (!storedHash) {
            return false;
        }

        const fingerprint = PackageCache.getFingerprint(buildFolder);
        if (fingerprint && fingerprint === PackageCache.readFile(fingerprintFile)) {
            return true;
        }

        // The timestamps can differ while the contents are the same.
        const buildHash = await hashBuildOutput(buildFolder);
        if (buildHash !== storedHash) {
            return false;
        }

        PackageCache.writeFile(fingerprintFile, fingerprint);
        return true;
    }

    async save(): Promise<void> {
        const { buildFolder, cacheFolder } = this.paths;

        // Comes first, so that a file that changes during the copy changes the fingerprint too.
        const fingerprint = PackageCache.getFingerprint(buildFolder);

        fs.rmSync(cacheFolder, { recursive: true, force: true });
        copyFolder(buildFolder, cacheFolder);
        await this.writeHash(fingerprint);
    }

    async restore(): Promise<void> {
        const { buildFolder, cacheFolder } = this.paths;

        this.emptyBuildFolder();
        copyFolder(cacheFolder, buildFolder);

        const fingerprint = PackageCache.getFingerprint(buildFolder);
        await this.writeHash(fingerprint);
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

    private static getFingerprint(folder: string): string | null {
        try {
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
        } catch {
            // The folder does not exist, or a file was deleted during the scan.
            return null;
        }
    }

    private static readFile(filePath: string): string | null {
        try {
            const content = fs.readFileSync(filePath, "utf8");
            return content.trim();
        } catch {
            return null;
        }
    }

    private async writeHash(fingerprint: string | null): Promise<void> {
        const { buildFolder, hashFile, fingerprintFile } = this.paths;

        const hash = await hashBuildOutput(buildFolder);
        if (!hash) {
            return;
        }

        PackageCache.writeFile(hashFile, hash);
        PackageCache.writeFile(fingerprintFile, fingerprint);
    }

    private static writeFile(filePath: string, content: string | null) {
        if (!content) {
            return;
        }

        const parentFolder = path.dirname(filePath);
        fs.mkdirSync(parentFolder, { recursive: true });
        fs.writeFileSync(filePath, content);
    }
}
