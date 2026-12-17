import fs from "node:fs";
import path from "node:path";
import { loadJsonFileSync } from "load-json-file";
import type { PackageJson } from "type-fest";

export interface PublicPackage {
    name: string;
    pkgRoot: string;
    publishDir: string;
    repositoryUrl?: string;
}

type WebinyPackageJson = PackageJson & { webiny?: { publishFrom?: string } };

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

        const pkgJson = loadJsonFileSync<WebinyPackageJson>(pkgJsonPath);

        if (pkgJson.private) {
            continue;
        }

        const publishFrom = pkgJson.webiny?.publishFrom;
        const publishDir = publishFrom ? path.join(pkgRoot, publishFrom) : pkgRoot;
        const repository = pkgJson.repository;
        const repositoryUrl = typeof repository === "string" ? repository : repository?.url;

        packages.push({ name: pkgJson.name!, pkgRoot, publishDir, repositoryUrl });
    }

    return packages;
}
