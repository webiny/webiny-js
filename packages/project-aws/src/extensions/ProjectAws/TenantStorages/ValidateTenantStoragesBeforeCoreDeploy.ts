import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import {
    GetProductionEnvironments,
    GetProjectConfigService,
    ProjectSdkParamsService,
    UiService
} from "@webiny/project/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { MainStorages } from "@webiny/project/mainStorage/index.js";
import {
    DeclaredStorages,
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

// Secrets Manager's limit for a secret's value, in bytes.
const SECRET_VALUE_LIMIT = 65_536;

const assertSecretSize = (storages: TenantStorage[]): void => {
    const size = storages.reduce((sum, storage) => sum + storage.estimateSecretEntrySize(), 0);
    if (size <= SECRET_VALUE_LIMIT) {
        return;
    }
    throw new GracefulError(
        `The ${storages.length} declared storages don't fit in the secret the API reads their connections from: they need about ${size} bytes, and Secrets Manager allows ${SECRET_VALUE_LIMIT}. Declare fewer storages (${storages[0].component}).`
    );
};

// IAM's limit for all inline policies of one role together, in characters.
const ROLE_POLICIES_LIMIT = 10_240;

// The policies' other parts, with the secrets that aren't an extra storage's.
const ROLE_POLICIES_OVERHEAD = 900;

// The schema setup's role names every storage's secrets.
const assertRolePoliciesSize = (storages: TenantStorage[]): void => {
    const size = storages.reduce((sum, storage) => {
        return sum + storage.estimatePolicySize();
    }, ROLE_POLICIES_OVERHEAD);
    if (size <= ROLE_POLICIES_LIMIT) {
        return;
    }
    throw new GracefulError(
        `The ${storages.length} declared storages have more secrets than one IAM role can be allowed to read: the schema setup's policies need about ${size} characters, and AWS allows ${ROLE_POLICIES_LIMIT} for each role. Declare fewer storages, or shorten their ids (${storages[0].component}).`
    );
};

/**
 * Before `deploy core`: prints the deploy's storages, so the config's storages can be read at a
 * glance (`Storages: default = DynamoDB + OpenSearch (root); pg-eu = Aurora Postgres "Postgres EU"`, or
 * `Storages: main = Aurora Postgres "Main" (default, root)` without a main storage), and stops the deploy when an extra storage can't be deployed:
 *
 * - an id that isn't a lowercase slug, is `default` (a main storage's), is another storage's (of any kind, Aurora or
 *   external), or is too long for its AWS resources' names;
 * - for a `<Infra.Core.TenantStorage.AuroraPostgres>`, no network for its cluster: no VPC, or an
 *   existing VPC without `postgresVpcConfig`;
 * - more storages than the secret with their connections (64 KB) or the policies of the role that
 *   reads their passwords (10,240 characters) can hold: AWS would refuse the API deploy later, after
 *   the clusters were created, with a message that doesn't say why.
 *
 * OpenSearch and blue-green deployments, which are DynamoDB-only, are allowed next to a DynamoDB main
 * storage: only the default storage runs on it. With a storage marked `default`, both are refused. Rendered by `ProjectAws`, so it sees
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
        const declaredStorages = DeclaredStorages.from({
            mainStorages: MainStorages.fromProjectConfig(projectConfig),
            tenantStorages: storages
        });

        const defaultStorage = DefaultStorage.fromProjectConfig(projectConfig);
        const { family, tenantStorage } = defaultStorage;
        const mainFamily = tenantStorage ? null : family;
        this.ui.info(declaredStorages.describe(mainFamily));

        if (!storages.length) {
            return;
        }

        declaredStorages.assertIds();
        assertIdLengths(storages);
        assertSecretSize(storages);
        assertRolePoliciesSize(storages);
        if (tenantStorage) {
            defaultStorage.assertNoDynamoDbOnlySettings(projectConfig);
        }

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
