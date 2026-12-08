import path from "path";
import fs from "fs";
import { ApiAfterBuild } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GetProjectService } from "@webiny/project/abstractions/index.js";
import { LoggerService } from "@webiny/project/abstractions/index.js";
import { getStandaloneBuildPaths } from "./getStandaloneBuildPaths.js";
import { getStandaloneDatabase } from "./getStandaloneDbDriver.js";
import { type StandaloneDatabase } from "./getStandaloneDbDriver.js";

/**
 * Keep the deploy artifact free of a driver it doesn't use. knex loads its SQL driver by client
 * string at runtime, so @vercel/nft (which traces static requires) can't tell which one the app uses
 * and copies BOTH drivers into build/node_modules. Only the configured factories are imported by the
 * api entry, so a driver no storage uses is dead weight. Remove it — a Postgres build ships no
 * `better-sqlite3`, a SQLite build no `pg`, unless it declares an extra storage
 * (`<Infra.TenantStorage.*>`, always Postgres): then it keeps both.
 *
 * Runs after CopyExternalDependencies (which does the nft copy). The package sets below are each
 * driver's own dependency closure; the two never overlap, so removing the unused one is safe.
 *
 * Note: `pg-connection-string` is deliberately NOT listed under postgres — despite the name it's a
 * dependency of knex itself (its `parse-connection` loads it for EVERY client), so removing it would
 * break a SQLite build (knex crashes with MODULE_NOT_FOUND at boot). Only genuinely driver-exclusive
 * packages belong here.
 */
const DRIVER_PACKAGES: Record<string, string[]> = {
    sqlite: ["better-sqlite3", "bindings", "file-uri-to-path"],
    postgres: ["pg", "pg-cloudflare", "pg-int8", "pg-pool", "pg-protocol", "pg-types", "pgpass"]
};

/** The driver no storage of the api uses, or `null` when every one is in use. */
export const getUnusedDbDriver = (database: StandaloneDatabase): "sqlite" | "postgres" | null => {
    if (database.driver === "postgres") {
        return "sqlite";
    }
    return database.tenantStorages.length > 0 ? null : "postgres";
};

class PruneUnusedDbDriverImpl implements ApiAfterBuild.Interface {
    constructor(
        private getProjectConfigService: GetProjectConfigService.Interface,
        private getProjectService: GetProjectService.Interface,
        private logger: LoggerService.Interface
    ) {}

    async execute() {
        const { buildDir } = getStandaloneBuildPaths(this.getProjectService);
        const nodeModules = path.join(buildDir, "node_modules");
        if (!fs.existsSync(nodeModules)) {
            return;
        }

        const database = await getStandaloneDatabase(this.getProjectConfigService);
        const unused = getUnusedDbDriver(database);
        if (!unused) {
            return;
        }

        let removed = 0;
        for (const pkg of DRIVER_PACKAGES[unused]) {
            const dir = path.join(nodeModules, pkg);
            if (fs.existsSync(dir)) {
                fs.rmSync(dir, { recursive: true, force: true });
                removed++;
            }
        }

        this.logger.debug("Pruned the unused %s database driver (%s package(s)).", unused, removed);
    }
}

export const PruneUnusedDbDriver = ApiAfterBuild.createImplementation({
    implementation: PruneUnusedDbDriverImpl,
    dependencies: [GetProjectConfigService, GetProjectService, LoggerService]
});
