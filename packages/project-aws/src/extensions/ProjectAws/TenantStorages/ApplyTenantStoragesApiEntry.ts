import path from "path";
import fs from "fs";
import {
    BuildAppWorkspaceService,
    GetApp,
    GetProjectConfigService,
    LoggerService
} from "@webiny/project/abstractions/index.js";
import { DatabaseSetup } from "@webiny/project/extensions/index.js";
import { type IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { getTemplatesFolderPath } from "~/utils/index.js";
import { getDeclaredTenantStorages } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";

/** The entry of each default storage family, with the declared Postgres storages added. */
const ENTRY_FOLDERS: Record<string, string> = {
    ddb: "ddb",
    "ddb+os": "ddb-os",
    pg: "pg"
};

/**
 * Whether the config declares any extra storage: an `<Infra.TenantStorage.AuroraPostgres>` or an
 * external one (`ExternalTenantStorage`, which a Postgres provider's storage component renders).
 */
export const hasTenantStorages = (projectConfig: IProjectConfigModel): boolean => {
    return getDeclaredTenantStorages(projectConfig).length > 0;
};

/**
 * Whether the config declares any `<Infra.TenantStorage.AuroraPostgres>`: a cluster on Amazon RDS,
 * which the functions verify with the RDS certificates.
 */
export const hasAuroraTenantStorages = (projectConfig: IProjectConfigModel): boolean => {
    return getDeclaredTenantStorages(projectConfig).some(storage => storage.ownsCluster());
};

/**
 * With a declared extra storage (Aurora or external), the api workspace gets the entry of its
 * default storage's family with the Postgres storages added (`createAwsPgTenantStorages`): the
 * DynamoDB, DynamoDB + OpenSearch or Postgres handlers, each with `tenantStorages`. Every API
 * function runs this one bundle, so all of them can run tenants on both families.
 *
 * Rendered by `ProjectAws`. The entries `<Infra.OpenSearch>` and `<Infra.AuroraPostgres />` copy
 * leave the workspace to this one when storages are declared, so the order the decorators run in
 * doesn't matter. Without declarations it changes nothing: the bundle is exactly as before.
 */
class ApplyTenantStoragesApiEntryDecorator implements BuildAppWorkspaceService.Interface {
    constructor(
        private getApp: GetApp.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface,
        private logger: LoggerService.Interface,
        private decoratee: BuildAppWorkspaceService.Interface
    ) {}

    async execute(appName: GetApp.AppName, options: BuildAppWorkspaceService.Options = {}) {
        const result = await this.decoratee.execute(appName, options);
        if (appName !== "api") {
            return result;
        }

        const projectConfig = await this.getProjectConfigService.execute();
        if (!hasTenantStorages(projectConfig)) {
            return result;
        }

        const [databaseSetup] = projectConfig.extensionsByType(DatabaseSetup);
        const setupName = databaseSetup?.params.setupName ?? "ddb";
        const folder = ENTRY_FOLDERS[setupName];
        if (!folder) {
            throw new Error(
                `Tenant storages can't be added to the "${setupName}" database setup: it has no API entry with them.`
            );
        }

        const app = this.getApp.execute("api");
        const entryFolderPath = path.join(
            getTemplatesFolderPath(),
            "extensions",
            "TenantStorages",
            folder,
            "api"
        );
        fs.cpSync(entryFolderPath, app.paths.workspaceFolder.toString(), {
            recursive: true,
            force: true
        });

        this.logger.debug(
            `Replaced the API Lambda function handlers with the "${folder}" ones with tenant storages.`
        );

        return result;
    }
}

export const ApplyTenantStoragesApiEntry = BuildAppWorkspaceService.createDecorator({
    decorator: ApplyTenantStoragesApiEntryDecorator,
    dependencies: [GetApp, GetProjectConfigService, LoggerService]
});
