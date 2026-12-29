import { getPackageCachePaths } from "./getPackageCachePaths";
import { PackageCache } from "./PackageCache";
import type { Package } from "./types";

export async function restoreFromCache(packages: Package[]): Promise<Package[]> {
    const restore = async (pkg: Package) => {
        const paths = getPackageCachePaths(pkg);
        const cache = new PackageCache(paths);

        // Checks the files themselves, because `webiny watch` and manual edits also change `dist`.
        if (await cache.matchesBuildFolder()) {
            return false;
        }

        await cache.restore();
        return true;
    };

    const restored = await Promise.all(packages.map(restore));

    return packages.filter((_, index) => restored[index]);
}
