import path from "node:path";
import { CACHE_FOLDER_PATH } from "./constants";
import { getBuildOutputFolder } from "./getBuildOutputFolder";
import type { PackageCachePaths } from "./PackageCache";
import type { Package } from "./types";

export function getPackageCachePaths(pkg: Package): PackageCachePaths {
    const { name } = pkg.packageJson;
    const buildFolder = getBuildOutputFolder(pkg);

    // Absolute, because the build worker runs in the package folder.
    return {
        buildFolder: path.resolve(buildFolder),
        cacheFolder: path.resolve(CACHE_FOLDER_PATH, name),
        hashFile: path.resolve(CACHE_FOLDER_PATH, `${name}.hash`),
        fingerprintFile: path.resolve(CACHE_FOLDER_PATH, `${name}.fingerprint`)
    };
}
