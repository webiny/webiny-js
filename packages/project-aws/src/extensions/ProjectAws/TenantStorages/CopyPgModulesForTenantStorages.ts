import {
    ApiAfterBuild,
    GetApp,
    GetProjectConfigService,
    UiService
} from "@webiny/project/abstractions/index.js";
import { CopyPgModulesAfterApiBuildImpl } from "~/extensions/Postgres/CopyPgModulesAfterApiBuild.js";
import { PostgresDatabaseConfig } from "~/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import { hasTenantStorages } from "./ApplyTenantStoragesApiEntry.js";

/**
 * After `build api`, with a `<Infra.TenantStorage.AuroraPostgres>` on a DynamoDB default storage:
 * puts knex and pg into the API's bundles and the RDS CA bundle into the web function's, as
 * `<Infra.AuroraPostgres />` does for a Postgres default. With a Postgres default this does
 * nothing: `<Infra.AuroraPostgres />` already copies both, and `ExternalPostgres` copies knex and pg
 * and, with tenant storages, the RDS CA bundle.
 */
class CopyPgModulesForTenantStoragesImpl implements ApiAfterBuild.Interface {
    private readonly copy: CopyPgModulesAfterApiBuildImpl;

    constructor(
        getApp: GetApp.Interface,
        ui: UiService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface
    ) {
        this.copy = new CopyPgModulesAfterApiBuildImpl(getApp, ui);
    }

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        if (
            !hasTenantStorages(projectConfig) ||
            PostgresDatabaseConfig.fromExtension(projectConfig)
        ) {
            return;
        }
        await this.copy.execute();
    }
}

export const CopyPgModulesForTenantStorages = ApiAfterBuild.createImplementation({
    implementation: CopyPgModulesForTenantStoragesImpl,
    dependencies: [GetApp, UiService, GetProjectConfigService]
});
