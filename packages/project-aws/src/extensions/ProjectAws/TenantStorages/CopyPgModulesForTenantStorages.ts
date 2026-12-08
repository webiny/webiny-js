import { ApiAfterBuild } from "@webiny/project/abstractions/index.js";
import { GetApp } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { UiService } from "@webiny/project/abstractions/index.js";
import { CopyPgModulesAfterApiBuildImpl } from "~/extensions/Postgres/CopyPgModulesAfterApiBuild.js";
import { getPostgresConfigFromExtension } from "~/pulumi/apps/extensions/getPostgresConfigFromExtension.js";
import { hasTenantStorages } from "./ApplyTenantStoragesApiEntry.js";

/**
 * After `build api`, with a `<Infra.TenantStorage.AuroraPostgres>` on a DynamoDB default storage:
 * puts knex and pg into the API's bundles and the RDS CA bundle into the web function's, as
 * `<Infra.AuroraPostgres />` does for a Postgres default (which already copies them, so this then
 * does nothing).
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
        if (!hasTenantStorages(projectConfig) || getPostgresConfigFromExtension(projectConfig)) {
            return;
        }
        await this.copy.execute();
    }
}

export const CopyPgModulesForTenantStorages = ApiAfterBuild.createImplementation({
    implementation: CopyPgModulesForTenantStoragesImpl,
    dependencies: [GetApp, UiService, GetProjectConfigService]
});
