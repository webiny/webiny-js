import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { assertTenantStorageIds } from "@webiny/project/tenantStorages/index.js";
import { type TenantStorageDeclaration } from "@webiny/project/tenantStorages/index.js";
import { Sqlite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Postgres } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Pglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { resolvePglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { type ResolvedPglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { TenantStoragePostgres } from "@webiny/project-extensions-standalone/extensions/index.js";
import { TenantStoragePglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { resolveTenantStoragePglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { toPostgresConnectionEnv } from "@webiny/project-extensions-standalone/extensions/index.js";

export type ServerDbDriver = "sqlite" | "postgres";

/**
 * An extra storage tenants can be placed on (`<Infra.TenantStorage.Postgres>`,
 * `<Infra.TenantStorage.Pglite>`). Every one is Postgres to the api.
 */
export interface StandaloneTenantStorage extends TenantStorageDeclaration {
    /**
     * The connection, under the `WEBINY_PG_*` names the api's Postgres connection reads. A PGlite
     * storage's has no port until its database starts, unless one is configured.
     */
    connection: Record<string, string>;
    /** Set for `<Infra.TenantStorage.Pglite>`: the database `watch` / `serve` start for it. */
    pglite?: ResolvedPglite;
}

/**
 * The api's databases. The default storage's driver picks the storage too: SQLite runs the SQLite
 * storage (`@webiny/api-storage-sqlite`), Postgres and PGlite the Postgres storage
 * (`@webiny/api-storage-pg`). Extra storages are always Postgres.
 */
export interface StandaloneDatabase {
    driver: ServerDbDriver;
    /** The default storage's family, as the storages line shows it. */
    family: "SQLite" | "Postgres" | "PGlite";
    /** Set for `<Infra.Pglite>`: the database `watch` / `serve` start for the api. */
    pglite?: ResolvedPglite;
    /** The extra storages, in the order the config declares them. */
    tenantStorages: StandaloneTenantStorage[];
}

/** What every PGlite needs to be reached: it accepts any credentials, and one connection at a time. */
const PGLITE_CONNECTION: Record<string, string> = {
    WEBINY_PG_HOST: "127.0.0.1",
    WEBINY_PG_USER: "postgres",
    WEBINY_PG_PASSWORD: "postgres",
    WEBINY_PG_DATABASE: "postgres",
    WEBINY_PG_POOL_MAX: "1"
};

/**
 * Resolve the standalone databases from the DB infra extensions declared in webiny.config.tsx: the
 * default storage (`<Infra.Sqlite>`, `<Infra.Postgres>` or `<Infra.Pglite>`, exactly one), and the
 * extra storages (`<Infra.TenantStorage.Postgres>`, `<Infra.TenantStorage.Pglite>`, any number, each
 * with an id of its own). Fails loud on a config that can't run.
 *
 * Queried without tags: the Infra.* extensions are project-level, not tagged to a specific app, so an
 * app-scoped config query would filter them out.
 */
export const getStandaloneDatabase = async (
    getProjectConfigService: GetProjectConfigService.Interface
): Promise<StandaloneDatabase> => {
    const projectConfig = await getProjectConfigService.execute();

    const sqlite = projectConfig.extensionsByType(Sqlite);
    const postgres = projectConfig.extensionsByType(Postgres);
    const pglite = projectConfig.extensionsByType(Pglite);

    const configured = [
        sqlite.length > 0 ? "<Infra.Sqlite>" : null,
        postgres.length > 0 ? "<Infra.Postgres>" : null,
        pglite.length > 0 ? "<Infra.Pglite>" : null
    ].filter(Boolean);

    if (configured.length === 0) {
        throw new Error(
            'No database configured. Add <Infra.Pglite />, <Infra.Postgres ... /> or <Infra.Sqlite filename="..." /> to webiny.config.'
        );
    }
    if (configured.length > 1) {
        throw new Error(
            `${configured.join(" and ")} are configured in webiny.config. Configure exactly one database.`
        );
    }

    const tenantStorages: StandaloneTenantStorage[] = [
        ...projectConfig.extensionsByType(TenantStoragePostgres).map(({ params }) => ({
            id: params.id,
            label: params.label,
            retired: params.retired === true,
            family: "Postgres",
            component: `<Infra.TenantStorage.Postgres id="${params.id}">`,
            connection: toPostgresConnectionEnv(params)
        })),
        ...projectConfig.extensionsByType(TenantStoragePglite).map(({ params }) => {
            const resolved = resolveTenantStoragePglite(params);
            return {
                id: params.id,
                label: params.label,
                retired: params.retired === true,
                family: "PGlite",
                component: `<Infra.TenantStorage.Pglite id="${params.id}">`,
                connection: {
                    ...PGLITE_CONNECTION,
                    ...(resolved.port !== null ? { WEBINY_PG_PORT: String(resolved.port) } : {})
                },
                pglite: resolved
            };
        })
    ];
    assertTenantStorageIds(tenantStorages);

    if (pglite.length > 0) {
        return {
            driver: "postgres",
            family: "PGlite",
            pglite: resolvePglite(pglite[0].params),
            tenantStorages
        };
    }
    if (postgres.length > 0) {
        return { driver: "postgres", family: "Postgres", tenantStorages };
    }
    return { driver: "sqlite", family: "SQLite", tenantStorages };
};
