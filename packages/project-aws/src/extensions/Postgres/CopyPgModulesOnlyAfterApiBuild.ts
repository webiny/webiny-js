import {
    ApiAfterBuild,
    GetApp,
    GetProjectConfigService,
    UiService
} from "@webiny/project/abstractions/index.js";
import { hasAuroraTenantStorages } from "~/extensions/ProjectAws/TenantStorages/ApplyTenantStoragesApiEntry.js";
import { CopyPgModulesAfterApiBuildImpl } from "./CopyPgModulesAfterApiBuild.js";

/**
 * After `build api` with a Postgres database outside Amazon RDS (`ExternalPostgres`): knex and pg
 * into each bundle, as with `<Infra.Core.AuroraPostgres />`. The RDS CA bundle, which only verifies
 * Amazon RDS certificates, goes into `build-web` only with
 * `<Infra.Core.TenantStorage.AuroraPostgres>`: the same condition on which
 * `PostgresDatabaseConfig.webFunctionEnv` points the web function's `NODE_EXTRA_CA_CERTS` at it.
 */
export class CopyPgModulesOnlyAfterApiBuildImpl
    extends CopyPgModulesAfterApiBuildImpl
    implements ApiAfterBuild.Interface
{
    constructor(
        getApp: GetApp.Interface,
        ui: UiService.Interface,
        private getProjectConfigService: GetProjectConfigService.Interface
    ) {
        super(getApp, ui);
    }

    protected override async shouldCopyRdsCaBundle(): Promise<boolean> {
        return hasAuroraTenantStorages(await this.getProjectConfigService.execute());
    }
}

export const CopyPgModulesOnlyAfterApiBuild = ApiAfterBuild.createImplementation({
    implementation: CopyPgModulesOnlyAfterApiBuildImpl,
    dependencies: [GetApp, UiService, GetProjectConfigService]
});
