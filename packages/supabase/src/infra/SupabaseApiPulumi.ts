import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import type { PulumiAppResource } from "@webiny/pulumi";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ApiPulumi } from "@webiny/project-extensions-aws/abstractions/features/pulumi/index.js";
import type { ApiPulumiApp } from "@webiny/project-aws/pulumi/apps/api/createApiPulumiApp.js";
import { createPostgresSecretPolicy } from "@webiny/project-aws/pulumi/apps/api/ApiSchemaSetup.js";
import { createLambdaRole } from "@webiny/project-aws/pulumi/apps/lambdaUtils.js";
import { SupabaseConfig } from "./SupabaseConfig.js";
import { createSupabaseSecrets } from "./SupabaseSecrets.js";

type LambdaFunction = PulumiAppResource<typeof aws.lambda.Function>;
type Dependency = pulumi.Input<pulumi.Resource>;

/* Adds variables to a function's env, over the ones it has. */
const addEnv = (fn: LambdaFunction, variables: Record<string, pulumi.Input<string>>) => {
    fn.config.environment(environment => ({
        ...environment,
        variables: { ...environment?.variables, ...variables }
    }));
};

/* Makes a resource wait for more resources than it already does. */
const addDependsOn = (
    resource: { opts: pulumi.CustomResourceOptions },
    dependencies: Dependency[]
) => {
    const current = resource.opts.dependsOn;
    const existing = Array.isArray(current) ? current : current ? [current] : [];
    resource.opts.dependsOn = [...(existing as Dependency[]), ...dependencies];
};

/**
 * Connects the api app to `<Infra.Supabase />`'s database. The api app adds the API's functions
 * and the schema-setup function as for any external Postgres database, with no database env; this
 * runs after its program, before any resource is created, and:
 *
 * - creates the two secrets with the roles' passwords (`createSupabaseSecrets`);
 * - gives every API function the transaction pooler as the app role (`SupabaseConfig.toLambdaEnv`):
 *   `graphql`, `graphql-stream`, `background-task` and `schema-setup` here, and the file-download
 *   and web functions through `graphql`'s env, which they copy;
 * - lets the API role, which those functions share, read the app role's secret, and only that;
 * - gives the schema setup a role of its own (the GraphQL function's policy, plus both secrets),
 *   and the session pooler as the migrator role (`SupabaseConfig.toSchemaSetupEnv`): only the setup
 *   may read the password of the role that owns the schema;
 * - makes the deploy's schema-setup invocation wait until both passwords are stored and the setup
 *   may read them.
 */
export const addSupabaseToApi = (app: ApiPulumiApp, supabase: SupabaseConfig) => {
    const { graphql, graphqlStream, backgroundTask, schemaSetup } = app.resources;
    if (!schemaSetup) {
        throw new Error(
            "The api app has no schema-setup function, which <Infra.Supabase /> sets the database up with."
        );
    }

    const secrets = createSupabaseSecrets(app, supabase);

    const apiEnv = supabase.toLambdaEnv(secrets.app.secret.output.arn);
    for (const fn of [
        graphql.functions.graphql,
        graphqlStream.functions.graphqlStream,
        backgroundTask.backgroundTask,
        schemaSetup.functions.schemaSetup
    ]) {
        addEnv(fn, apiEnv);
    }

    app.addResource(aws.iam.RolePolicy, {
        name: "supabase-api-pg-secret",
        config: {
            role: graphql.role.output.id,
            policy: secrets.app.secret.output.arn.apply(arn =>
                JSON.stringify(createPostgresSecretPolicy([arn]))
            )
        }
    });

    const setupRole = createLambdaRole(app, {
        name: "supabase-schema-setup-role",
        policy: graphql.policy.output
    });
    const setupSecretPolicy = app.addResource(aws.iam.RolePolicy, {
        name: "supabase-schema-setup-pg-secret",
        config: {
            role: setupRole.output.id,
            policy: pulumi
                .all([secrets.app.secret.output.arn, secrets.migrator.secret.output.arn])
                .apply(arns => JSON.stringify(createPostgresSecretPolicy(arns)))
        }
    });

    const setup = schemaSetup.functions.schemaSetup;
    setup.config.role(setupRole.output.arn);
    addEnv(setup, supabase.toSchemaSetupEnv(secrets.migrator.secret.output.arn));

    addDependsOn(schemaSetup.invocation, [
        setupSecretPolicy.output,
        secrets.app.version.output,
        secrets.migrator.version.output
    ]);

    return { secrets, setupRole, setupSecretPolicy };
};

/** The api app's Pulumi part of `<Infra.Supabase />`: see `addSupabaseToApi`. */
export class SupabaseApiPulumiImpl implements ApiPulumi.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute(app: ApiPulumi.Params) {
        const projectConfig = await this.getProjectConfigService.execute();
        const supabase = SupabaseConfig.fromProjectConfig(projectConfig);
        if (!supabase) {
            return;
        }
        addSupabaseToApi(app as ApiPulumiApp, supabase);
    }
}

export const SupabaseApiPulumi = ApiPulumi.createImplementation({
    implementation: SupabaseApiPulumiImpl,
    dependencies: [GetProjectConfigService]
});
