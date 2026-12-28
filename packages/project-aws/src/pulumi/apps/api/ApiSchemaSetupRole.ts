import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import type { PulumiAppResource } from "@webiny/pulumi";
import { createLambdaRole } from "~/pulumi/apps/lambdaUtils.js";
import { createPostgresSecretPolicy } from "./ApiSchemaSetup.js";
import type { ApiPulumiApp } from "./createApiPulumiApp.js";

type Dependency = pulumi.Input<pulumi.Resource>;
type SchemaSetupFunction = PulumiAppResource<typeof aws.lambda.Function>;

export interface SchemaSetupRole {
    role: PulumiAppResource<typeof aws.iam.Role>;
}

export interface AddSchemaSetupSecretsParams {
    /*
     * The provider's name, e.g. `supabase`. Names its policy (`<name>-schema-setup-pg-secret`), and
     * the role itself when this provider is the first to ask for it.
     */
    name: string;
    /* The secrets the schema setup reads passwords from: every app's and migrator's. */
    secretArns: pulumi.Input<string>[];
    /* What the deploy's setup invocation waits for besides the policy: the secrets' versions. */
    dependencies?: Dependency[];
}

/*
 * The role each api app's schema-setup function runs with once an external provider asked for one.
 * Keyed on the function, so every provider of one deploy finds the same role.
 */
const roles = new WeakMap<SchemaSetupFunction, SchemaSetupRole>();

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
 * For an external Postgres provider's `ApiPulumi` extension (Supabase, PlanetScale): lets the
 * schema-setup function read the provider's database passwords, the migrators' included, which only
 * the setup may read.
 *
 * The setup runs with one IAM role for every provider of the project, so a project may mix them:
 * one default storage, and tenant storages of any provider next to it. The first provider to call
 * this creates the role (`<name>-schema-setup-role`: the GraphQL function's policy, and the api app's
 * own secrets, if any: the Aurora clusters' and the tenant storages' connections) and gives it to the
 * function. Every provider,
 * the first included, adds a policy of its own to it for its secrets. A project on one provider
 * keeps the resources and names it had before providers could share the role.
 *
 * The deploy's setup invocation waits until every policy is in place and `dependencies` exist.
 */
export const addSchemaSetupSecrets = (
    app: ApiPulumiApp,
    params: AddSchemaSetupSecretsParams
): SchemaSetupRole & { secretPolicy: PulumiAppResource<typeof aws.iam.RolePolicy> } => {
    const { graphql, schemaSetup } = app.resources;
    if (!schemaSetup) {
        throw new Error(
            `The api app has no schema-setup function, which sets the ${params.name} databases up.`
        );
    }
    const setup = schemaSetup.functions.schemaSetup;

    let shared = roles.get(setup);
    if (!shared) {
        const role = createLambdaRole(app, {
            name: `${params.name}-schema-setup-role`,
            policy: graphql.policy.output
        });
        shared = { role };
        roles.set(setup, shared);
        setup.config.role(role.output.arn);

        // What the API role may read of the api app's own: the Aurora clusters' secrets
        // (`<Infra.Core.AuroraPostgres />`, each `<Infra.Core.TenantStorage.AuroraPostgres>`),
        // whose databases the setup sets up too, and the tenant storages' one, which has every
        // storage's connection.
        if (schemaSetup.secretPolicy) {
            const clusterSecretPolicy = app.addResource(aws.iam.RolePolicy, {
                name: `${params.name}-schema-setup-cluster-secrets`,
                config: {
                    role: role.output.id,
                    policy: schemaSetup.secretPolicy.output.policy
                }
            });
            addDependsOn(schemaSetup.invocation, [clusterSecretPolicy.output]);
        }
    }

    const secretPolicy = app.addResource(aws.iam.RolePolicy, {
        name: `${params.name}-schema-setup-pg-secret`,
        config: {
            role: shared.role.output.id,
            policy: pulumi
                .all(params.secretArns)
                .apply(arns => JSON.stringify(createPostgresSecretPolicy(arns)))
        }
    });
    addDependsOn(schemaSetup.invocation, [secretPolicy.output, ...(params.dependencies ?? [])]);

    return { ...shared, secretPolicy };
};
