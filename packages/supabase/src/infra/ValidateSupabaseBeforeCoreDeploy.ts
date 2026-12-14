import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { AuroraPostgresCluster } from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { getOsConfigFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getOsConfigFromExtension.js";
import { getBgDeploymentsConfigFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getBgDeploymentsConfigFromExtension.js";
import { getTenantStoragesFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getTenantStoragesFromExtension.js";

const CONFIG_FILE = "webiny.config.tsx";
const COMPONENT = "<Infra.Supabase />";

const refuse = (message: string, reason: string, other: string) => {
    return GracefulError.from(
        new Error(message),
        [reason, "", "Remove %s, or remove %s, from your %s config file."].join("\n"),
        other,
        COMPONENT,
        CONFIG_FILE
    );
};

/**
 * Stops `deploy core` when `<Infra.Supabase />` is combined with settings it can't run with:
 *
 * - `<Infra.AuroraPostgres />`: the API runs on one default database.
 * - OpenSearch, and blue-green deployments (which bring the Sync System): both are DynamoDB-only.
 * - a `<Infra.TenantStorage.AuroraPostgres>`: extra storages next to a Supabase default storage
 *   aren't supported yet.
 *
 * Unlike `<Infra.AuroraPostgres />` it needs no VPC: the functions reach the pooler over the
 * internet (through the VPC's NAT gateway when they are in one).
 */
export class ValidateSupabaseBeforeCoreDeployImpl implements CoreBeforeDeploy.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();

        if (projectConfig.extensionsByType(AuroraPostgresCluster).length) {
            throw refuse(
                "Cannot deploy Supabase and Aurora Postgres together.",
                "The API runs on one default database: Supabase or an Aurora cluster.",
                "<Infra.AuroraPostgres />"
            );
        }

        if (getOsConfigFromExtension(projectConfig)) {
            throw refuse(
                "Cannot deploy Postgres with OpenSearch enabled.",
                "OpenSearch only works with the DynamoDB database setup.",
                "<Infra.OpenSearch enabled />"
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

        if (getTenantStoragesFromExtension(projectConfig).length) {
            throw refuse(
                "Cannot deploy Supabase with tenant storages.",
                "Extra tenant storages aren't supported next to a Supabase default storage yet.",
                "<Infra.TenantStorage.AuroraPostgres>"
            );
        }
    }
}

export const ValidateSupabaseBeforeCoreDeploy = CoreBeforeDeploy.createImplementation({
    implementation: ValidateSupabaseBeforeCoreDeployImpl,
    dependencies: [GetProjectConfigService]
});
