import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import type { PulumiAppResource } from "@webiny/pulumi";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ApiPulumi } from "@webiny/project-extensions-aws/abstractions/features/pulumi/index.js";
import type { ApiPulumiApp } from "@webiny/project-aws/pulumi/apps/api/createApiPulumiApp.js";
import { createPostgresSecretPolicy } from "@webiny/project-aws/pulumi/apps/api/ApiSchemaSetup.js";
import { addTenantStorageEntries } from "@webiny/project-aws/pulumi/apps/api/ApiTenantStorages.js";
import { tenantStorageNamePrefix } from "@webiny/project-aws/extensions/ProjectAws/TenantStorages/AddTenantStorages.js";
import { createLambdaRole } from "@webiny/project-aws/pulumi/apps/lambdaUtils.js";
import { PlanetScaleConfig, PlanetScaleTenantStorage } from "./PlanetScaleConfig.js";
import { createPlanetScaleSecrets, type PlanetScaleSecrets } from "./PlanetScaleSecrets.js";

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
 * Connects the api app to the project's PlanetScale databases: `<Infra.PlanetScale />`'s
 * (`database`, the default storage) and each `<Infra.TenantStorage.PlanetScale>`'s (`storages`),
 * in any mix with DynamoDB and Aurora. The api app adds the API's functions and the schema-setup
 * function with no PlanetScale env; this runs after its program, before any resource is created,
 * and:
 *
 * - creates two secrets per database with its roles' passwords (`createPlanetScaleSecrets`);
 * - with `<Infra.PlanetScale />`, gives every API function the branch's PgBouncer as its app role
 *   (`PlanetScaleConfig.toLambdaEnv`): `graphql`, `graphql-stream`, `background-task` and
 *   `schema-setup` here, and the file-download and web functions through `graphql`'s env, which
 *   they copy; and the schema setup the direct connection as its migrator role
 *   (`toSchemaSetupEnv`);
 * - adds each storage's entry, with both connections, to the same functions'
 *   `WEBINY_TENANT_STORAGES` (`addTenantStorageEntries`);
 * - lets the API role, which those functions share, read the app roles' secrets, and only those;
 * - gives the schema setup a role of its own: the GraphQL function's policy, the secrets of the
 *   Aurora clusters the api app set up (if any), and every PlanetScale secret. Only the setup may
 *   read the password of a role that owns a schema;
 * - makes the deploy's schema-setup invocation wait until every password is stored and the setup
 *   may read it.
 */
export const addPlanetScaleToApi = (
    app: ApiPulumiApp,
    database: PlanetScaleConfig | undefined,
    storages: PlanetScaleTenantStorage[] = []
) => {
    if (!database && !storages.length) {
        return undefined;
    }

    const { graphql, graphqlStream, backgroundTask, schemaSetup } = app.resources;
    if (!schemaSetup) {
        throw new Error(
            "The api app has no schema-setup function, which sets the PlanetScale databases up."
        );
    }
    const setup = schemaSetup.functions.schemaSetup;

    const secrets: PlanetScaleSecrets[] = [];

    if (database) {
        const defaultSecrets = createPlanetScaleSecrets(app, database);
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
        const storageSecrets = createPlanetScaleSecrets(app, storage.database, {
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
        name: "planetscale-api-pg-secret",
        config: {
            role: graphql.role.output.id,
            policy: pulumi
                .all(appArns)
                .apply(arns => JSON.stringify(createPostgresSecretPolicy(arns)))
        }
    });

    const setupRole = createLambdaRole(app, {
        name: "planetscale-schema-setup-role",
        policy: graphql.policy.output
    });
    const setupSecretPolicy = app.addResource(aws.iam.RolePolicy, {
        name: "planetscale-schema-setup-pg-secret",
        config: {
            role: setupRole.output.id,
            policy: pulumi
                .all([...appArns, ...migratorArns])
                .apply(arns => JSON.stringify(createPostgresSecretPolicy(arns)))
        }
    });
    const setupDependencies: Dependency[] = [setupSecretPolicy.output];

    // The Aurora clusters' secrets the API role may read (`<Infra.AuroraPostgres />`, each
    // `<Infra.TenantStorage.AuroraPostgres>`): the setup sets those databases up too.
    if (schemaSetup.secretPolicy) {
        const clusterSecretPolicy = app.addResource(aws.iam.RolePolicy, {
            name: "planetscale-schema-setup-cluster-secrets",
            config: {
                role: setupRole.output.id,
                policy: schemaSetup.secretPolicy.output.policy
            }
        });
        setupDependencies.push(clusterSecretPolicy.output);
    }

    setup.config.role(setupRole.output.arn);

    addDependsOn(schemaSetup.invocation, [
        ...setupDependencies,
        ...secrets.flatMap(item => [item.app.version.output, item.migrator.version.output])
    ]);

    return { secrets, setupRole, setupSecretPolicy };
};

/** The api app's Pulumi part of `<Infra.PlanetScale />` and `<Infra.TenantStorage.PlanetScale>`. */
export class PlanetScaleApiPulumiImpl implements ApiPulumi.Interface {
    constructor(private getProjectConfigService: GetProjectConfigService.Interface) {}

    async execute(app: ApiPulumi.Params) {
        const projectConfig = await this.getProjectConfigService.execute();
        addPlanetScaleToApi(
            app as ApiPulumiApp,
            PlanetScaleConfig.fromProjectConfig(projectConfig),
            PlanetScaleTenantStorage.allFromProjectConfig(projectConfig)
        );
    }
}

export const PlanetScaleApiPulumi = ApiPulumi.createImplementation({
    implementation: PlanetScaleApiPulumiImpl,
    dependencies: [GetProjectConfigService]
});
