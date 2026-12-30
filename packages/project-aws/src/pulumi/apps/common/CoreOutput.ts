import { createAppModule, type PulumiAppModule } from "@webiny/pulumi";
import { getAwsProjectSdk } from "~/pulumi/getAwsProjectSdk.js";
import type { ApiStackOutputService } from "@webiny/project-extensions-aws/abstractions/services/ApiStackOutputService.js";
import type { ServiceManifest } from "~/pulumi/utils/addServiceManifestTableItem.js";

export type CoreOutput = PulumiAppModule<typeof CoreOutput>;

export interface ICoreOutput {
    deploymentId: string;
    region: string;
    dynamoDbTable: string;
    iotAuthorizerName: string;
    cognitoUserPoolArn: string;
    cognitoAppClientId: string;
    cognitoUserPoolId: string;
    cognitoUserPoolPasswordPolicy: ApiStackOutputService.PasswordPolicy;
    fileManagerBucketId: string;
    fileManagerBucketArn: string;
    /*
     * The core's DynamoDB tables. Absent with a Postgres default storage: the core creates
     * none. The types stay non-optional so existing `CorePulumi` / `ApiPulumi` code keeps
     * compiling.
     */
    primaryDynamodbTableArn: string;
    primaryDynamodbTableName: string;
    primaryDynamodbTableHashKey: string;
    primaryDynamodbTableRangeKey: string;
    auditLogsDynamodbTableArn: string;
    auditLogsDynamodbTableName: string;
    auditLogsDynamodbTableHashKey: string;
    auditLogsDynamodbTableRangeKey: string;
    eventBusName: string;
    eventBusArn: string;
    vpcPublicSubnetIds: string[] | undefined;
    vpcPrivateSubnetIds: string[] | undefined;
    vpcSecurityGroupIds: string[] | undefined;
    opensearchDomainArn: string | undefined;
    opensearchDomainEndpoint: string | undefined;
    opensearchDynamodbTableHashKey: string;
    opensearchDynamodbTableRangeKey: string;
    opensearchDynamodbTableArn: string | undefined;
    opensearchDynamodbTableName: string | undefined;
    /*
     * Set with `<Infra.Core.AuroraPostgres />`. The password is in the `pgSecretArn` secret, never
     * here. `pgProxyHost` is set with `<Infra.Core.AuroraPostgres rdsProxy />` only.
     */
    pgWriterHost: string | undefined;
    pgReaderHost: string | undefined;
    pgProxyHost: string | undefined;
    pgPort: number | undefined;
    pgDatabase: string | undefined;
    pgUser: string | undefined;
    pgSecretArn: string | undefined;
    /*
     * Set with a Postgres default storage: the core's service manifests (`core`, and any a
     * `CorePulumi` extension adds). The core deploys before the api's schema-setup function exists,
     * so the api deploy stores them in the database.
     */
    serviceManifests: ServiceManifest[] | undefined;
    /*
     * Every `<Infra.Core.TenantStorage.AuroraPostgres>`, with its cluster's connection outputs,
     * then every external storage, with `external: true` and none. An empty list without
     * declarations; absent on a core deployed before tenant storages existed.
     */
    storages: TenantStorageOutput[] | undefined;
}

const POSTGRES_OUTPUTS = [
    "pgWriterHost",
    "pgReaderHost",
    "pgProxyHost",
    "pgPort",
    "pgDatabase",
    "pgUser",
    "pgSecretArn"
] as const;

export type PostgresOutputs = Pick<ICoreOutput, (typeof POSTGRES_OUTPUTS)[number]>;

/**
 * One storage in the core stack's `storages` output (`AddTenantStorages`): what the deploy guard
 * compares (`EnsureStoragesNotRemoved`) and what the api app connects with. No password: the API reads
 * it from the storage's secret. `TenantStorage` writes it (`toOutput`) and reads it back
 * (`fromDeployed`).
 */
export interface TenantStorageOutput extends PostgresOutputs {
    id: string;
    label: string;
    retired: boolean;
    /** Marked with `default`: the project's default storage. Absent on every other storage. */
    default?: boolean;
    /** Its family, e.g. "Aurora Postgres"; absent on a core deployed before it was recorded. */
    family?: string;
    /** The component that declared it; absent on a core deployed before it was recorded. */
    component?: string;
    /**
     * A storage in a database Webiny doesn't create (`ExternalTenantStorage`): no connection outputs.
     * Its provider's extension adds its entry to the API's tenant storages' secret.
     */
    external?: boolean;
}

/* The Postgres connection outputs of the core stack, for the API app. No password among them. */
export const pickPostgresOutputs = (output: Record<string, unknown>): PostgresOutputs => {
    return Object.fromEntries(
        POSTGRES_OUTPUTS.map(name => [name, output[name]])
    ) as unknown as PostgresOutputs;
};

export const CoreOutput = createAppModule({
    name: "CoreOutput",
    config(app) {
        return app.addHandler(async () => {
            const sdk = await getAwsProjectSdk();

            const output = await sdk.getAppStackOutput("core");
            if (!output) {
                throw new Error("Core application is not deployed.");
            }

            return {
                fileManagerBucketId: output["fileManagerBucketId"],
                primaryDynamodbTableArn: output["primaryDynamodbTableArn"],
                primaryDynamodbTableName: output["primaryDynamodbTableName"],
                primaryDynamodbTableHashKey: output["primaryDynamodbTableHashKey"],
                primaryDynamodbTableRangeKey: output["primaryDynamodbTableRangeKey"],
                auditLogsDynamodbTableArn: output["auditLogsDynamodbTableArn"],
                auditLogsDynamodbTableName: output["auditLogsDynamodbTableName"],
                auditLogsDynamodbTableHashKey: output["auditLogsDynamodbTableHashKey"],
                auditLogsDynamodbTableRangeKey: output["auditLogsDynamodbTableRangeKey"],
                cognitoUserPoolId: output["cognitoUserPoolId"],
                cognitoUserPoolArn: output["cognitoUserPoolArn"],
                cognitoUserPoolPasswordPolicy: output["cognitoUserPoolPasswordPolicy"],
                cognitoAppClientId: output["cognitoAppClientId"],
                eventBusName: output["eventBusName"],
                eventBusArn: output["eventBusArn"],
                // These outputs are optional, since VPC is not always enabled.
                vpcPublicSubnetIds: output["vpcPublicSubnetIds"],
                vpcPrivateSubnetIds: output["vpcPrivateSubnetIds"],
                vpcSecurityGroupIds: output["vpcSecurityGroupIds"],
                // These outputs are optional, since Opensearch is not always enabled.
                opensearchDomainArn: output["opensearchDomainArn"],
                opensearchDomainEndpoint: output["opensearchDomainEndpoint"],
                opensearchDynamodbTableArn: output["opensearchDynamodbTableArn"],
                opensearchDynamodbTableName: output["opensearchDynamodbTableName"],
                // These outputs are optional, since Postgres is not always enabled.
                ...pickPostgresOutputs(output),
                serviceManifests: output["serviceManifests"],
                // Every extra storage, Aurora and external; none on an older core.
                storages: output["storages"] ?? []
            } as ICoreOutput;
        });
    }
});
