import * as aws from "@pulumi/aws";
import type * as pulumi from "@pulumi/pulumi";
import type { PulumiApp } from "@webiny/pulumi";
import type { PulumiAppModule } from "@webiny/pulumi";
import { createAppModule } from "@webiny/pulumi";
import { CoreOutput } from "~/pulumi/apps/common/CoreOutput.js";
import type { TenantStorageOutput } from "~/pulumi/apps/common/CoreOutput.js";
import { TenantStorage } from "~/pulumi/apps/extensions/TenantStorage.js";
import { getPostgresLambdaEnv } from "./ApiSchemaSetup.js";
import type { TenantStorageEntry } from "./ApiTenantStorages.js";

export const TENANT_STORAGES_SECRET_ARN_ENV = "WEBINY_TENANT_STORAGES_SECRET_ARN";
export const TENANT_STORAGES_SECRET_VERSION_ENV = "WEBINY_TENANT_STORAGES_SECRET_VERSION";

export type ApiTenantStoragesSecret = PulumiAppModule<typeof ApiTenantStoragesSecret>;

/*
 * The extra storages' connections, in one Secrets Manager secret: Lambda allows 4 KB for all of a
 * function's env, which a few storages would fill. The value is a JSON list of
 * `{ id, label, retired, type, connection }`, as `createAwsPgTenantStorages` reads it, with no
 * password in it. It starts with the core's clusters, retired ones included; external storages'
 * providers add theirs (`addTenantStorageEntries`).
 *
 * The functions get the version too, so a changed list changes their env: no warm function keeps
 * running on the old one.
 */
export const ApiTenantStoragesSecret = createAppModule({
    name: "ApiTenantStoragesSecret",
    config(app: PulumiApp) {
        const core = app.getModule(CoreOutput);

        const secret = app.addResource(aws.secretsmanager.Secret, {
            name: "tenant-storages",
            config: {
                description: "The connections of the Webiny API's tenant storages. No passwords.",
                recoveryWindowInDays: app.env.isProduction ? 7 : 0
            }
        });

        const version = app.addResource(aws.secretsmanager.SecretVersion, {
            name: "tenant-storages",
            config: {
                secretId: secret.output.id,
                secretString: core.apply(({ storages }) => createClusterEntries(storages ?? []))
            },
            // A changed list must get a version id of its own.
            opts: { replaceOnChanges: ["secretString"] }
        });

        const env: Record<string, pulumi.Input<string>> = {
            [TENANT_STORAGES_SECRET_ARN_ENV]: secret.output.arn,
            [TENANT_STORAGES_SECRET_VERSION_ENV]: version.output.versionId
        };

        return { secret, version, env };
    }
});

const createClusterEntries = (outputs: TenantStorageOutput[]): string => {
    const entries: TenantStorageEntry[] = [];
    for (const output of outputs) {
        const storage = TenantStorage.fromDeployed(output);
        if (!storage.ownsCluster()) {
            continue;
        }
        // The CA bundle is the process's: the functions get it once, for every storage.
        const { NODE_EXTRA_CA_CERTS: _, ...connection } = getPostgresLambdaEnv(output);
        entries.push(storage.toEntry(connection));
    }
    return JSON.stringify(entries);
};
