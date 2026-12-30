import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { getOsConfigFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getOsConfigFromExtension.js";
import { getBgDeploymentsConfigFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getBgDeploymentsConfigFromExtension.js";
import { PLANETSCALE_COMPONENT } from "~/params.js";
import { PlanetScaleConfig } from "./PlanetScaleConfig.js";
import { PlanetScaleDatabases } from "./PlanetScaleDatabases.js";

const CONFIG_FILE = "webiny.config.tsx";

const refuse = (message: string, reason: string, other: string) => {
    return GracefulError.from(
        new Error(message),
        [reason, "", "Remove %s, or remove %s, from your %s config file."].join("\n"),
        other,
        PLANETSCALE_COMPONENT,
        CONFIG_FILE
    );
};

/**
 * Stops `deploy core` (and, through `ValidatePlanetScaleBeforeApiDeploy`, `deploy api` on its own)
 * when the project's PlanetScale databases (`<Infra.Core.PlanetScale />` and each
 * `<Infra.Core.TenantStorage.PlanetScale>`) are combined with settings they can't run with:
 *
 * - `<Infra.Core.PlanetScale />` with OpenSearch, or with blue-green deployments (which bring the
 *   Sync System): both are DynamoDB-only. A PlanetScale tenant storage is fine next to them: only
 *   the default storage runs on DynamoDB + OpenSearch. One marked with `default` isn't, which
 *   `@webiny/project-aws` refuses for every kind (`ValidateTenantStoragesBeforeCoreDeploy`);
 * - two of them in the same branch and schema, or one role pair in two schemas
 *   (`PlanetScaleDatabases.assertApart`).
 *
 * A second main storage next to it is refused by `@webiny/project-aws` (`RefuseSecondMainStorage`).
 * Tenant storages of any kind may sit next to any main storage, and next to each other: Supabase,
 * PlanetScale and Aurora ones in any mix. Their schema setup shares one IAM role
 * (`addSchemaSetupSecrets`). Their ids, the storages line and the removal guard are
 * `@webiny/project-aws`'s, for every kind of storage alike. Unlike Aurora, none of
 * them needs a VPC: the functions reach the branch's host over the internet (through the VPC's NAT
 * gateway when they are in one).
 */
export class ValidatePlanetScaleBeforeCoreDeployImpl implements CoreBeforeDeploy.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();

        if (PlanetScaleConfig.fromProjectConfig(projectConfig)) {
            this.assertMainStorageSettings(projectConfig);
        }

        PlanetScaleDatabases.fromProjectConfig(projectConfig).assertApart();
    }

    private assertMainStorageSettings(projectConfig: IProjectConfigModel) {
        if (getOsConfigFromExtension(projectConfig)) {
            throw refuse(
                "Cannot deploy Postgres with OpenSearch enabled.",
                "OpenSearch only works with the DynamoDB database setup.",
                "<Infra.Core.OpenSearch enabled />"
            );
        }

        const bgDeploymentsConfig = getBgDeploymentsConfigFromExtension(projectConfig);
        if (bgDeploymentsConfig && bgDeploymentsConfig.enabled) {
            throw refuse(
                "Cannot deploy Postgres with blue-green deployments.",
                "Blue-green deployments and the Sync System only work with the DynamoDB database setup.",
                "<Infra.BlueGreenDeployments enabled />"
            );
        }
    }
}

export const ValidatePlanetScaleBeforeCoreDeploy = CoreBeforeDeploy.createImplementation({
    implementation: ValidatePlanetScaleBeforeCoreDeployImpl,
    dependencies: [GetProjectConfigService]
});
