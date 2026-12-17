import fs from "node:fs";
import path from "node:path";
import { loadJsonFileSync } from "load-json-file";
import type { PackageJson } from "type-fest";

export interface PublicPackage {
    name: string;
    pkgRoot: string;
    publishDir: string;
}

/**
 * Every non-private package under `packages/`, with the folder it is published from.
 */
export function listPublicPackages(cwd = process.cwd()): PublicPackage[] {
    const packagesDir = path.resolve(cwd, "packages");
    const entries = fs.readdirSync(packagesDir, { withFileTypes: true });

    const packages: PublicPackage[] = [];

    for (const entry of entries) {
        if (!entry.isDirectory()) {
            continue;
        }

        const pkgRoot = path.join(packagesDir, entry.name);
        const pkgJsonPath = path.join(pkgRoot, "package.json");

        if (!fs.existsSync(pkgJsonPath)) {
            continue;
        }

        const pkgJson = loadJsonFileSync<PackageJson>(pkgJsonPath);

        if (pkgJson.private) {
            continue;
        }

        const webiny = (pkgJson as any).webiny as { publishFrom?: string } | undefined;
        const publishDir = webiny?.publishFrom ? path.join(pkgRoot, webiny.publishFrom) : pkgRoot;

        packages.push({ name: pkgJson.name!, pkgRoot, publishDir });
    }

    return packages;
}
