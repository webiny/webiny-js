import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { getOsConfigFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getOsConfigFromExtension.js";
import { getBgDeploymentsConfigFromExtension } from "@webiny/project-aws/pulumi/apps/extensions/getBgDeploymentsConfigFromExtension.js";
import { SUPABASE_COMPONENT } from "~/params.js";
import { SupabaseConfig } from "./SupabaseConfig.js";
import { SupabaseDatabases } from "./SupabaseDatabases.js";

const CONFIG_FILE = "webiny.config.tsx";

const refuse = (message: string, reason: string, other: string) => {
    return GracefulError.from(
        new Error(message),
        [reason, "", "Remove %s, or remove %s, from your %s config file."].join("\n"),
        other,
        SUPABASE_COMPONENT,
        CONFIG_FILE
    );
};

/**
 * Stops `deploy core` when the project's Supabase databases (`<Infra.Core.Supabase />` and each
 * `<Infra.Core.TenantStorage.Supabase>`) are combined with settings they can't run with:
 *
 * - `<Infra.Core.Supabase />` with OpenSearch, or with blue-green deployments (which bring the Sync
 *   System): both are DynamoDB-only. A Supabase tenant storage is fine next to them: only the
 *   default storage runs on DynamoDB + OpenSearch. One marked with `default` isn't, which
 *   `@webiny/project-aws` refuses for every kind (`ValidateTenantStoragesBeforeCoreDeploy`);
 * - two of them in the same project and schema, or one role pair in two schemas
 *   (`SupabaseDatabases.assertApart`, which a standalone server runs before it starts, too).
 *
 * A second main storage next to it is refused by `@webiny/project-aws` (`RefuseSecondMainStorage`).
 * Tenant storages of any kind may sit next to any main storage. Their ids, the storages line and the
 * removal guard are `@webiny/project-aws`'s, for every kind of storage alike. Unlike Aurora, none of
 * them needs a VPC: the functions reach the pooler over the internet (through the VPC's NAT gateway
 * when they are in one).
 */
export class ValidateSupabaseBeforeCoreDeployImpl implements CoreBeforeDeploy.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();

        if (SupabaseConfig.fromProjectConfig(projectConfig)) {
            this.assertMainStorageSettings(projectConfig);
        }

        SupabaseDatabases.fromProjectConfig(projectConfig).assertApart();
    }

    private assertMainStorageSettings(
        projectConfig: Parameters<typeof SupabaseConfig.fromProjectConfig>[0]
    ) {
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

export const ValidateSupabaseBeforeCoreDeploy = CoreBeforeDeploy.createImplementation({
    implementation: ValidateSupabaseBeforeCoreDeployImpl,
    dependencies: [GetProjectConfigService]
});
