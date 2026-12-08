import { replaceInPath } from "replace-in-path";
import { BuildAppWorkspaceService } from "@webiny/project/abstractions/index.js";
import { GetApp } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GetProjectService } from "@webiny/project/abstractions/index.js";
import { LoggerService } from "@webiny/project/abstractions/index.js";
import { UiService } from "@webiny/project/abstractions/index.js";
import { getStandaloneDatabase } from "./getStandaloneDbDriver.js";
import { formatStandaloneStoragesLine } from "./tenantStoragesEnv.js";

/**
 * Generate the api composition root's database connection and storage from the DB infra extension
 * declared in webiny.config.tsx (`<Infra.Sqlite>` / `<Infra.Postgres>` / `<Infra.Pglite>`), and its
 * extra storages from the `<Infra.TenantStorage.*>` declarations.
 * The api entry template ships with `__WEBINY_DB_CONNECTION__` / `__WEBINY_STORAGE__` /
 * `__WEBINY_TENANT_STORAGES__` placeholders;
 * after the base workspace build copies it in, this decorator resolves the configured database and
 * substitutes the matching connection factory and storage (each imported from its own module path,
 * so only the chosen driver and storage are traced into the bundle). The handler stays the same
 * (`createSqlApiHandler`): SQLite runs the SQLite storage, Postgres and PGlite the Postgres storage.
 *
 * Extra storages are Postgres (`createPgTenantStorages`, which reads their connections from
 * `WEBINY_TENANT_STORAGES` when the api starts). The build passes their ids, so an api started
 * without a declared storage's connection stops with a message naming it. With none declared, the
 * placeholder becomes `[]` and nothing of `@webiny/api-storage-pg` is imported.
 *
 * This decorates the workspace build (rather than an ApiBeforeBuild hook) so it runs right after the
 * template is copied — the entry file must exist to substitute — and in both `build` and `watch`.
 * It also prints the storages line there, once per `build` / `watch`.
 */
const DATABASES = {
    sqlite: {
        connection: {
            name: "createSqliteConnection",
            modulePath: "@webiny/api-storage-sqlite/createSqliteConnection.js"
        },
        storage: {
            name: "createSqliteStorage",
            modulePath: "@webiny/api-storage-sqlite/createSqliteStorage.js"
        }
    },
    postgres: {
        connection: {
            name: "createPgConnection",
            modulePath: "@webiny/api-storage-pg/createPgConnection.js"
        },
        storage: {
            name: "createPgStorage",
            modulePath: "@webiny/api-storage-pg/createPgStorage.js"
        }
    }
} as const;

const TENANT_STORAGES = {
    name: "createPgTenantStorages",
    modulePath: "@webiny/api-storage-pg/createPgTenantStorages.js"
} as const;

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The substitutions that turn the entry template into the project's entry. `replaceInPath` treats
 * `find` as a regex, so the literal patterns are escaped.
 */
export const getApiEntrySubstitutions = (params: {
    driver: keyof typeof DATABASES;
    tenantStorageIds: string[];
}): { find: string; replaceWith: string }[] => {
    const { connection, storage } = DATABASES[params.driver];

    // The template imports the placeholders from the real package (so it parses, lints, and passes
    // dependency checks). Rewrite those imports to the chosen connection's and storage's own
    // module paths — so nft traces only the selected driver into the bundle — then swap the call
    // sites.
    const placeholderConnectionImport =
        'import { __WEBINY_DB_CONNECTION__ } from "@webiny/api-storage-sqlite";';
    const placeholderStorageImport =
        'import { __WEBINY_STORAGE__ } from "@webiny/api-storage-sqlite";';
    const placeholderTenantStoragesImport =
        'import { __WEBINY_TENANT_STORAGES__ } from "@webiny/api-storage-sqlite";';

    const tenantStorages =
        params.tenantStorageIds.length > 0
            ? [
                  {
                      find: escapeRegExp(placeholderTenantStoragesImport),
                      replaceWith: `import { ${TENANT_STORAGES.name} } from "${TENANT_STORAGES.modulePath}";`
                  },
                  {
                      find: escapeRegExp("__WEBINY_TENANT_STORAGES__()"),
                      replaceWith: `${TENANT_STORAGES.name}({ ids: ${JSON.stringify(params.tenantStorageIds)} })`
                  }
              ]
            : [
                  {
                      // The line goes, not just the import.
                      find: `${escapeRegExp(placeholderTenantStoragesImport)}\\r?\\n`,
                      replaceWith: ""
                  },
                  { find: escapeRegExp("__WEBINY_TENANT_STORAGES__()"), replaceWith: "[]" }
              ];

    return [
        {
            find: escapeRegExp(placeholderConnectionImport),
            replaceWith: `import { ${connection.name} } from "${connection.modulePath}";`
        },
        { find: escapeRegExp("__WEBINY_DB_CONNECTION__("), replaceWith: `${connection.name}(` },
        {
            find: escapeRegExp(placeholderStorageImport),
            replaceWith: `import { ${storage.name} } from "${storage.modulePath}";`
        },
        { find: escapeRegExp("__WEBINY_STORAGE__("), replaceWith: `${storage.name}(` },
        ...tenantStorages
    ];
};

class GenerateApiDbConnectionImpl implements BuildAppWorkspaceService.Interface {
    constructor(
        private getProjectConfigService: GetProjectConfigService.Interface,
        private getProjectService: GetProjectService.Interface,
        private logger: LoggerService.Interface,
        private ui: UiService.Interface,
        private decoratee: BuildAppWorkspaceService.Interface
    ) {}

    async execute(appName: GetApp.AppName, options: BuildAppWorkspaceService.Options = {}) {
        // Copy the app template into the workspace first — the entry file must exist to substitute.
        await this.decoratee.execute(appName, options);

        // The database connection lives in the api app only.
        if (appName !== "api") {
            return;
        }

        const database = await getStandaloneDatabase(this.getProjectConfigService);
        this.ui.info("%s", formatStandaloneStoragesLine(database));

        const project = this.getProjectService.execute();
        const entryFile = project.paths.workspaceFolder
            .join("apps", "api", "graphql", "src", "index.ts")
            .toString();

        replaceInPath(
            entryFile,
            getApiEntrySubstitutions({
                driver: database.driver,
                tenantStorageIds: database.tenantStorages.map(storage => storage.id)
            })
        );

        this.logger.debug(
            "Generated api database connection and storage (%s), with %s extra storage(s).",
            database.driver,
            database.tenantStorages.length
        );
    }
}

export const GenerateApiDbConnection = BuildAppWorkspaceService.createDecorator({
    decorator: GenerateApiDbConnectionImpl,
    dependencies: [GetProjectConfigService, GetProjectService, LoggerService, UiService]
});
