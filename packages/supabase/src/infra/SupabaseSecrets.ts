import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import type { PulumiApp } from "@webiny/pulumi";
import type { SupabaseConfig } from "./SupabaseConfig.js";

/**
 * The Secrets Manager secrets `<Infra.Core.Supabase />`'s two role passwords live in, so no
 * password goes into a function's env: each holds `{ "username", "password" }`, the role's pooler
 * user (`<role>.<ref>`) and its password, of which the functions only read the password.
 *
 * - `supabase-app-pg`: the app role's, which every API function reads (`WEBINY_PG_SECRET_ARN`).
 * - `supabase-migrator-pg`: the migrator role's, which only the schema setup reads
 *   (`WEBINY_PG_SETUP_SECRET_ARN`), with a role of its own.
 *
 * An extra storage's two are named the same after its prefix (`storage-<id>-supabase-app-pg`), as
 * an Aurora storage's resources are.
 *
 * The passwords come from the component's params and are kept encrypted in the Pulumi state. A
 * changed password reaches the secret on the next deploy, and the functions read it again after
 * their next failed login.
 */
export const createSupabaseSecrets = (
    app: PulumiApp,
    supabase: SupabaseConfig,
    options: { namePrefix?: string; storage?: string } = {}
) => {
    const namePrefix = options.namePrefix ?? "";
    const of = options.storage ? ` of the tenant storage "${options.storage}"` : "";
    const createSecret = (suffix: string, role: string, password: string, what: string) => {
        const name = `${namePrefix}${suffix}`;
        const secret = app.addResource(aws.secretsmanager.Secret, {
            name,
            config: {
                description: `The Supabase password of ${what}${of} (${role}).`,
                // Outside production, a destroyed project can be deployed again at once.
                recoveryWindowInDays: app.env.isProduction ? 7 : 0
            }
        });

        const version = app.addResource(aws.secretsmanager.SecretVersion, {
            name,
            config: {
                secretId: secret.output.id,
                secretString: pulumi.secret(
                    JSON.stringify({ username: supabase.poolerUser(role), password })
                )
            }
        });

        return { secret, version };
    };

    return {
        app: createSecret(
            "supabase-app-pg",
            supabase.appRole,
            supabase.appPassword,
            "the role the API runs as"
        ),
        migrator: createSecret(
            "supabase-migrator-pg",
            supabase.migratorRole,
            supabase.migratorPassword,
            "the role the schema setup runs as"
        )
    };
};

export type SupabaseSecrets = ReturnType<typeof createSupabaseSecrets>;
