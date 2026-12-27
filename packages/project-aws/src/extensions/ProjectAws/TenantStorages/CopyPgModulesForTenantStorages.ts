import {
    ApiAfterBuild,
    GetApp,
    GetProjectConfigService,
    UiService
} from "@webiny/project/abstractions/index.js";
import { CopyPgModulesAfterApiBuildImpl } from "~/extensions/Postgres/CopyPgModulesAfterApiBuild.js";
import { PostgresDatabaseConfig } from "~/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import { hasAuroraTenantStorages, hasTenantStorages } from "./ApplyTenantStoragesApiEntry.js";

/* Copies the RDS CA bundle into the web function's bundle only for a cluster on Amazon RDS. */
class CopyPgModulesWithRdsCaFor extends CopyPgModulesAfterApiBuildImpl {
    constructor(
        getApp: GetApp.Interface,
        ui: UiService.Interface,
        private readonly copyRdsCaBundle: () => Promise<boolean>
    ) {
        super(getApp, ui);
    }

    protected override shouldCopyRdsCaBundle(): Promise<boolean> {
        return this.copyRdsCaBundle();
    }
}

/**
 * After `build api`, with a tenant storage next to a DynamoDB main storage, or without a main storage: puts knex and pg into the
 * API's bundles, as `<Infra.Core.AuroraPostgres />` does for a Postgres default, and, with a
 * `<Infra.Core.TenantStorage.AuroraPostgres>`, the RDS CA bundle into the web function's. An
 * external storage's provider ships what its database is verified with. With a Postgres default
 * this does nothing: `<Infra.Core.AuroraPostgres />` already copies both, and `ExternalPostgres`
 * copies knex and pg and, with Aurora tenant storages, the RDS CA bundle.
 */
class CopyPgModulesForTenantStoragesImpl implements ApiAfterBuild.Interface {
    private readonly copy: CopyPgModulesAfterApiBuildImpl;

    constructor(
        getApp: GetApp.Interface,
        ui: UiService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface
    ) {
        this.copy = new CopyPgModulesWithRdsCaFor(getApp, ui, async () => {
            return hasAuroraTenantStorages(await this.getProjectConfigService.execute());
        });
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
