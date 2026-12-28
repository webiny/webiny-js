import { getPackages } from "../../utils/getPackages";
import { WorkspaceGraph } from "../../utils/WorkspaceGraph.js";
import { Package } from "./types";
import { getBuildMeta } from "./getBuildMeta";
import { getPackageCachePaths } from "./getPackageCachePaths";
import { PackageCache } from "./PackageCache";
import { getEffectiveHashes } from "./getEffectiveHashes";

interface GetBuildPlanOptions {
    cache?: boolean;
    packagesWhitelist?: string[];
}

export async function getBuildPlan(options: GetBuildPlanOptions = {}) {
    const metaJson = getBuildMeta();

    const packagesNoCache: Package[] = [];
    const packagesUseCache: Package[] = [];

    const allWorkspacePackages = getPackages({
        includes: ["/packages/"]
    }) as Package[];

    let workspacesPackages = allWorkspacePackages.filter(pkg => pkg.mustBuild);

    const packagesWhitelist = options.packagesWhitelist;
    if (Array.isArray(packagesWhitelist) && packagesWhitelist.length) {
        workspacesPackages = workspacesPackages.filter(pkg => {
            return packagesWhitelist.includes(pkg.name);
        });
    }

    const useCache = options.cache ?? false;

    const workspaceGraph = new WorkspaceGraph({
        ignore: []
    });

    // Dependency-aware build key per package: changes when the package's own
    // source, any transitive workspace dependency, or any resolved third-party
    // dependency changes — so dependents of a changed package are detected as
    // misses on a plain build.
    const buildKeys = await getEffectiveHashes(allWorkspacePackages, workspacesPackages);

    // Determine for which packages we can use the cached built code, and for which we need to execute build.
    if (!useCache) {
        workspacesPackages.forEach(pkg => packagesNoCache.push(pkg));
    } else {
        for (const workspacePackage of workspacesPackages) {
            const cachePaths = getPackageCachePaths(workspacePackage);
            const cache = new PackageCache(cachePaths);
            if (!cache.exists()) {
                packagesNoCache.push(workspacePackage);
                continue;
            }

            const key = buildKeys.get(workspacePackage.name) ?? "";

            const packageMeta = metaJson.packages[workspacePackage.packageJson.name] || {};

            if (packageMeta.sourceHash === key) {
                packagesUseCache.push(workspacePackage);
            } else {
                packagesNoCache.push(workspacePackage);
            }
        }
    }

    // Dependents of a changed package no longer need explicit tainting: the
    // dependency-aware key folds in dependency keys, so any dependent of a
    // changed package is already a cache miss above.

    if (packagesNoCache.length === 0) {
        return {
            buildOrder: [],
            dependencies: {},
            packagesNoCache,
            packagesUseCache,
            cacheEnabled: useCache,
            allPackages: workspacesPackages,
            buildKeys
        };
    }

    const rawPackagesList: Record<string, string[]> = workspaceGraph.toposort();

    const buildOrder = Object.keys(rawPackagesList).filter(name => {
        return packagesNoCache.some(pkg => pkg.name === name);
    });

    return {
        buildOrder,
        dependencies: rawPackagesList,
        packagesNoCache,
        packagesUseCache,
        cacheEnabled: useCache,
        allPackages: workspacesPackages,
        buildKeys
    };
}
