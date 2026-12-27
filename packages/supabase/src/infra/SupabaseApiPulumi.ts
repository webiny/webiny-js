import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import type { PulumiAppResource } from "@webiny/pulumi";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ApiPulumi } from "@webiny/project-extensions-aws/abstractions/features/pulumi/index.js";
import type { ApiPulumiApp } from "@webiny/project-aws/pulumi/apps/api/createApiPulumiApp.js";
import { createPostgresSecretPolicy } from "@webiny/project-aws/pulumi/apps/api/ApiSchemaSetup.js";
import { addTenantStorageEntries } from "@webiny/project-aws/pulumi/apps/api/ApiTenantStorages.js";
import { tenantStorageNamePrefix } from "@webiny/project-aws/extensions/ProjectAws/TenantStorages/AddTenantStorages.js";
import { addSchemaSetupSecrets } from "@webiny/project-aws/pulumi/apps/api/ApiSchemaSetupRole.js";
import { SupabaseConfig, SupabaseTenantStorage } from "./SupabaseConfig.js";
import { createSupabaseSecrets, type SupabaseSecrets } from "./SupabaseSecrets.js";

type LambdaFunction = PulumiAppResource<typeof aws.lambda.Function>;

/* Adds variables to a function's env, over the ones it has. */
const addEnv = (fn: LambdaFunction, variables: Record<string, pulumi.Input<string>>) => {
    fn.config.environment(environment => ({
        ...environment,
        variables: { ...environment?.variables, ...variables }
    }));
};

/**
 * Connects the api app to the project's Supabase databases: `<Infra.Core.Supabase />`'s
 * (`database`, the default storage) and each `<Infra.Core.TenantStorage.Supabase>`'s (`storages`),
 * in any mix with DynamoDB, Aurora and other providers' storages. The api app adds the API's
 * functions and the schema-setup function with no Supabase env; this runs after its program, before
 * any resource is created, and:
 *
 * - creates two secrets per database with its roles' passwords (`createSupabaseSecrets`);
 * - with `<Infra.Core.Supabase />`, gives every API function the transaction pooler as its app role
 *   (`SupabaseConfig.toLambdaEnv`): `graphql`, `graphql-stream`, `background-task` and
 *   `schema-setup` here, and the file-download and web functions through `graphql`'s env, which
 *   they copy; and the schema setup the session pooler as its migrator role (`toSchemaSetupEnv`);
 * - adds each storage's entry, with both connections, to the secret those functions read their extra
 *   storages from (`addTenantStorageEntries`);
 * - lets the API role, which those functions share, read the app roles' secrets, and only those;
 * - lets the schema setup read every Supabase secret, through the IAM role every external
 *   provider of the project shares (`addSchemaSetupSecrets`), so tenant storages of other
 *   providers may sit next to these. Only the setup may read the password of a role that owns
 *   a schema;
 * - makes the deploy's schema-setup invocation wait until every password is stored and the setup
 *   may read it.
 */
export const addSupabaseToApi = (
    app: ApiPulumiApp,
    database: SupabaseConfig | undefined,
    storages: SupabaseTenantStorage[] = []
) => {
    if (!database && !storages.length) {
        return undefined;
    }

    const { graphql, graphqlStream, backgroundTask, schemaSetup } = app.resources;
    if (!schemaSetup) {
        throw new Error(
            "The api app has no schema-setup function, which sets the Supabase databases up."
        );
    }
    const setup = schemaSetup.functions.schemaSetup;

    const secrets: SupabaseSecrets[] = [];

    if (database) {
        const defaultSecrets = createSupabaseSecrets(app, database);
        secrets.push(defaultSecrets);
        const apiEnv = database.toLambdaEnv(defaultSecrets.app.secret.output.arn);
        for (const fn of [
            graphql.functions.graphql,
            graphqlStream.functions.graphqlStream,
            backgroundTask.backgroundTask,
            setup
        ]) {
            addEnv(fn, apiEnv);
        }
        addEnv(setup, database.toSchemaSetupEnv(defaultSecrets.migrator.secret.output.arn));
    }

    const entries = storages.map(storage => {
        const storageSecrets = createSupabaseSecrets(app, storage.database, {
            namePrefix: tenantStorageNamePrefix(storage.id),
            storage: storage.id
        });
        secrets.push(storageSecrets);
        return storage.toEntry(
            storageSecrets.app.secret.output.arn,
            storageSecrets.migrator.secret.output.arn
        );
    });
    addTenantStorageEntries(app, entries);

    const appArns = secrets.map(item => item.app.secret.output.arn);
    const migratorArns = secrets.map(item => item.migrator.secret.output.arn);

    app.addResource(aws.iam.RolePolicy, {
        name: "supabase-api-pg-secret",
        config: {
            role: graphql.role.output.id,
            policy: pulumi
                .all(appArns)
                .apply(arns => JSON.stringify(createPostgresSecretPolicy(arns)))
        }
    });

    // The schema setup's role, which every external provider of the project shares.
    const { role: setupRole, secretPolicy: setupSecretPolicy } = addSchemaSetupSecrets(app, {
        name: "supabase",
        secretArns: [...appArns, ...migratorArns],
        dependencies: secrets.flatMap(item => [
            item.app.version.output,
            item.migrator.version.output
        ])
    });

    return { secrets, setupRole, setupSecretPolicy };
};

/**
 * The api app's Pulumi part of `<Infra.Core.Supabase />` and `<Infra.Core.TenantStorage.Supabase>`.
 */
export class SupabaseApiPulumiImpl implements ApiPulumi.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute(app: ApiPulumi.Params) {
        const projectConfig = await this.getProjectConfigService.execute();
        addSupabaseToApi(
            app as ApiPulumiApp,
            SupabaseConfig.fromProjectConfig(projectConfig),
            SupabaseTenantStorage.allFromProjectConfig(projectConfig)
        );
    }
}

export const SupabaseApiPulumi = ApiPulumi.createImplementation({
    implementation: SupabaseApiPulumiImpl,
    dependencies: [GetProjectConfigService]
});
