import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import {
    GetProductionEnvironments,
    GetProjectConfigService,
    ProjectSdkParamsService,
    UiService
} from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import {
    assertTenantStorageIds,
    formatStoragesLine,
    type TenantStorageDeclaration
} from "@webiny/project/tenantStorages/index.js";
import { getDeclaredTenantStorages } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import type { TenantStorage } from "~/pulumi/apps/extensions/TenantStorage.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";
import { assertPostgresNetwork } from "~/extensions/Postgres/assertPostgresNetwork.js";

/**
 * The longest storage id on AWS. The id goes into the names of the storage's resources
 * (`storage-<id>-pg-db-reader-15`, `storage-<id>-pg-proxy`), and AWS names a cluster, an instance and a
 * proxy with at most 63 characters, Pulumi's random suffix and the project's resource name prefix
 * included. External storages keep to it too: their providers name resources by the id as well.
 */
export const MAX_AWS_TENANT_STORAGE_ID_LENGTH = 20;

const assertIdLengths = (storages: TenantStorageDeclaration[]): void => {
    for (const storage of storages) {
        if (storage.id.length > MAX_AWS_TENANT_STORAGE_ID_LENGTH) {
            throw new GracefulError(
                `${storage.component} has the id "${storage.id}", which is longer than ${MAX_AWS_TENANT_STORAGE_ID_LENGTH} characters. The id names the storage's AWS resources, whose names AWS limits. Use a shorter id, e.g. "pg-eu".`
            );
        }
    }
};

/**
 * The most `WEBINY_TENANT_STORAGES` may take of an API function's environment. Lambda allows 4 KB for
 * all of a function's variables, names and values together; the rest is left for the function's
 * other variables (tables, bucket, Cognito, the default storage's Postgres settings, the project's
 * own `<EnvVar>`s).
 */
export const TENANT_STORAGES_ENV_BUDGET = 2560;

/**
 * The size `WEBINY_TENANT_STORAGES` will have, before the storages' databases exist: each storage's
 * entry as it estimates it (`TenantStorage.estimateEnvSize`), in a JSON list.
 */
export const estimateTenantStoragesEnvSize = (storages: TenantStorage[]): number => {
    const entries = storages.reduce((sum, storage) => sum + storage.estimateEnvSize(), 0);
    // The brackets, and the comma between two entries.
    const list = 2 + entries + Math.max(storages.length - 1, 0);
    return Buffer.byteLength("WEBINY_TENANT_STORAGES", "utf8") + list;
};

const assertEnvSize = (storages: TenantStorage[]): void => {
    const size = estimateTenantStoragesEnvSize(storages);
    if (size <= TENANT_STORAGES_ENV_BUDGET) {
        return;
    }
    throw new GracefulError(
        `The ${storages.length} declared storages don't fit in the API functions' environment: their connections need about ${size} bytes, and at most ${TENANT_STORAGES_ENV_BUDGET} of Lambda's 4 KB are left for them. Declare fewer storages, or shorten their ids and labels (${storages[0].component}).`
    );
};

/**
 * Before `deploy core`: prints the deploy's storages, so the config's storages can be read at a
 * glance (`Storages: default = DynamoDB + OpenSearch (root); pg-eu = Aurora Postgres "Postgres EU"`),
 * and stops the deploy when an extra storage can't be deployed:
 *
 * - an id that isn't a lowercase slug, is `default`, is another storage's (of any kind, Aurora or
 *   external), or is too long for its AWS resources' names;
 * - for a `<Infra.TenantStorage.AuroraPostgres>`, no network for its cluster: no VPC, or an
 *   existing VPC without `postgresVpcConfig`;
 * - more storages than the API functions' environment can carry (Lambda's 4 KB): AWS would refuse
 *   the API deploy later, after the clusters were created, with a message that doesn't say why.
 *
 * OpenSearch is allowed: only the default storage runs on it. Rendered by `ProjectAws`, so it sees
 * every declaration.
 */
export class ValidateTenantStoragesBeforeCoreDeployImpl implements CoreBeforeDeploy.Interface {
    constructor(
        private getProjectConfigService: GetProjectConfigService.Interface,
        private projectSdkParamsService: ProjectSdkParamsService.Interface,
        private getProductionEnvironments: GetProductionEnvironments.Interface,
        private ui: UiService.Interface
    ) {}

    async execute() {
        const projectConfig = await this.getProjectConfigService.execute();
        const storages = getDeclaredTenantStorages(projectConfig);

        this.ui.info(
            formatStoragesLine({
                defaultFamily: DefaultStorage.fromProjectConfig(projectConfig).family,
                storages
            })
        );

        if (!storages.length) {
            return;
        }

        assertTenantStorageIds(storages);
        assertIdLengths(storages);
        assertEnvSize(storages);

        // A network for the clusters the core creates; an external storage's database has its own.
        const clusters = storages.filter(storage => storage.ownsCluster());
        if (!clusters.length) {
            return;
        }
        const { env } = this.projectSdkParamsService.get();
        const productionEnvironments = await this.getProductionEnvironments.execute();
        assertPostgresNetwork({
            projectConfig,
            isProduction: productionEnvironments.includes(env),
            component: clusters[0].component
        });
    }
}

export const ValidateTenantStoragesBeforeCoreDeploy = CoreBeforeDeploy.createImplementation({
    implementation: ValidateTenantStoragesBeforeCoreDeployImpl,
    dependencies: [
        GetProjectConfigService,
        ProjectSdkParamsService,
        GetProductionEnvironments,
        UiService
    ]
});
