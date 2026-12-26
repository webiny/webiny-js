import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import type { PulumiApp } from "@webiny/pulumi";
import type { PlanetScaleConfig } from "./PlanetScaleConfig.js";

/**
 * The Secrets Manager secrets a PlanetScale database's two role passwords live in, so no password
 * goes into a function's env: each holds `{ "username", "password" }`, the role's login
 * (`<role>.<branch id>`) and its password, of which the functions only read the password.
 *
 * - `planetscale-app-pg`: the app role's, which every API function reads (`WEBINY_PG_SECRET_ARN`).
 * - `planetscale-migrator-pg`: the migrator role's, which only the schema setup reads
 *   (`WEBINY_PG_SETUP_SECRET_ARN`), with a role of its own.
 *
 * An extra storage's two are named the same after its prefix (`storage-<id>-planetscale-app-pg`),
 * as an Aurora storage's resources are.
 *
 * The passwords come from the component's params and are kept encrypted in the Pulumi state. A
 * changed password reaches the secret on the next deploy, and the functions read it again within
 * 5 minutes.
 */
export const createPlanetScaleSecrets = (
    app: PulumiApp,
    planetScale: PlanetScaleConfig,
    options: { namePrefix?: string; storage?: string } = {}
) => {
    const namePrefix = options.namePrefix ?? "";
    const of = options.storage ? ` of the tenant storage "${options.storage}"` : "";
    const createSecret = (suffix: string, role: string, password: string, what: string) => {
        const name = `${namePrefix}${suffix}`;
        const secret = app.addResource(aws.secretsmanager.Secret, {
            name,
            config: {
                description: `The PlanetScale password of ${what}${of} (${role}).`,
                // Outside production, a destroyed project can be deployed again at once.
                recoveryWindowInDays: app.env.isProduction ? 7 : 0
            }
        });

        const version = app.addResource(aws.secretsmanager.SecretVersion, {
            name,
            config: {
                secretId: secret.output.id,
                secretString: pulumi.secret(
                    JSON.stringify({ username: planetScale.branchUser(role), password })
                )
            }
        });

        return { secret, version };
    };

    return {
        app: createSecret(
            "planetscale-app-pg",
            planetScale.appRole,
            planetScale.appPassword,
            "the role the API runs as"
        ),
        migrator: createSecret(
            "planetscale-migrator-pg",
            planetScale.migratorRole,
            planetScale.migratorPassword,
            "the role the schema setup runs as"
        )
    };
};

export type PlanetScaleSecrets = ReturnType<typeof createPlanetScaleSecrets>;
