import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GetProductionEnvironments } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { UiService } from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { assertTenantStorageIds } from "@webiny/project/tenantStorages/index.js";
import { formatStoragesLine } from "@webiny/project/tenantStorages/index.js";
import { getDefaultStorageFamily } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import { getTenantStoragesFromExtension } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import { type AuroraPostgresTenantStorage } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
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
 * The most `WEBINY_TENANT_STORAGES` may take of an API function's environment. Lambda allows 4 KB for
 * all of a function's variables, names and values together; the rest is left for the function's
 * other variables (tables, bucket, Cognito, the default storage's Postgres settings, the project's
 * own `<EnvVar>`s).
 */
export const TENANT_STORAGES_ENV_BUDGET = 2560;

/** An AWS-generated part of a name, as long as AWS makes it. */
const generated = (length: number) => "x".repeat(length);

/**
 * The size `WEBINY_TENANT_STORAGES` will have, before the clusters exist: each storage's entry with
 * its own id and label, and hosts and a secret ARN as long as AWS names them for that id
 * (`getTenantStoragesLambdaEnv` builds the real one from the core's outputs).
 */
export const estimateTenantStoragesEnvSize = (
    storages: Array<Pick<AuroraPostgresTenantStorage, "id" | "label">>
): number => {
    const region = "xx-xxxxxxxxx-1";
    const value = JSON.stringify(
        storages.map(({ id, label }) => {
            const name = `${generated(8)}-storage-${id}-pg`;
            return {
                id,
                label,
                retired: false,
                type: "postgres",
                connection: {
                    WEBINY_PG_HOST: `${name}-proxy-${generated(7)}.proxy-${generated(12)}.${region}.rds.amazonaws.com`,
                    WEBINY_PG_WRITER_HOST: `${name}-db-${generated(7)}.cluster-${generated(12)}.${region}.rds.amazonaws.com`,
                    WEBINY_PG_PORT: "5432",
                    WEBINY_PG_DATABASE: generated(8),
                    WEBINY_PG_USER: generated(8),
                    WEBINY_PG_SECRET_ARN: `arn:aws:secretsmanager:${region}:${generated(12)}:secret:${name}-db-${generated(7)}-${generated(6)}`,
                    WEBINY_PG_SSL: "true"
                }
            };
        })
    );
    return Buffer.byteLength("WEBINY_TENANT_STORAGES" + value, "utf8");
};

const assertEnvSize = (storages: AuroraPostgresTenantStorage[]): void => {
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
 * and stops the deploy when a `<Infra.TenantStorage.AuroraPostgres>` can't be deployed:
 *
 * - an id that isn't a lowercase slug, is `default`, is another storage's, or is too long for its
 *   AWS resources' names;
 * - no network for its cluster: no VPC, or an existing VPC without `postgresVpcConfig`;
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
        assertEnvSize(storages);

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
