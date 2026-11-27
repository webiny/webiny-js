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
    formatStoragesLine
} from "@webiny/project/tenantStorages/index.js";
import {
    getDefaultStorageFamily,
    getTenantStoragesFromExtension,
    type AuroraPostgresTenantStorage
} from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import { assertPostgresNetwork } from "~/extensions/Postgres/assertPostgresNetwork.js";

/**
 * The longest storage id on AWS. The id goes into the names of the storage's resources
 * (`storage-<id>-pg-db-reader-15`, `storage-<id>-pg-proxy`), and AWS names a cluster, an instance and a
 * proxy with at most 63 characters, Pulumi's random suffix and the project's resource name prefix
 * included.
 */
export const MAX_AWS_TENANT_STORAGE_ID_LENGTH = 20;

const assertIdLengths = (storages: AuroraPostgresTenantStorage[]): void => {
    for (const storage of storages) {
        if (storage.id.length > MAX_AWS_TENANT_STORAGE_ID_LENGTH) {
            throw new GracefulError(
                `${storage.component} has the id "${storage.id}", which is longer than ${MAX_AWS_TENANT_STORAGE_ID_LENGTH} characters. The id names the storage's AWS resources, whose names AWS limits. Use a shorter id, e.g. "pg-eu".`
            );
        }
    }
};

/**
 * Before `deploy core`: prints the deploy's storages, so the config's storages can be read at a
 * glance (`Storages: default = DynamoDB + OpenSearch (root); pg-eu = Aurora Postgres "Postgres EU"`),
 * and stops the deploy when a `<Infra.TenantStorage.AuroraPostgres>` can't be deployed:
 *
 * - an id that isn't a lowercase slug, is `default`, is another storage's, or is too long for its
 *   AWS resources' names;
 * - no network for its cluster: no VPC, or an existing VPC without `postgresVpcConfig`.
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
        const storages = getTenantStoragesFromExtension(projectConfig);

        this.ui.info(
            formatStoragesLine({
                defaultFamily: getDefaultStorageFamily(projectConfig),
                storages
            })
        );

        if (!storages.length) {
            return;
        }

        assertTenantStorageIds(storages);
        assertIdLengths(storages);

        const { env } = this.projectSdkParamsService.get();
        const productionEnvironments = await this.getProductionEnvironments.execute();
        assertPostgresNetwork({
            projectConfig,
            isProduction: productionEnvironments.includes(env),
            component: storages[0].component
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
