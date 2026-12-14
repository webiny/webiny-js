import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import type { PulumiApp, PulumiAppModule } from "@webiny/pulumi";
import { createAppModule } from "@webiny/pulumi";
import type { SupabaseDatabaseConfig } from "~/pulumi/apps/extensions/SupabaseDatabaseConfig.js";

export interface ApiSupabaseSecretsParams {
    supabase: SupabaseDatabaseConfig;
}

export type ApiSupabaseSecrets = PulumiAppModule<typeof ApiSupabaseSecrets>;

/**
 * The Secrets Manager secrets `<Infra.Supabase />`'s two role passwords live in, so no password goes
 * into a function's env: each holds `{ "username", "password" }`, the role's pooler user
 * (`<role>.<ref>`) and its password, of which the functions only read the password.
 *
 * - `supabase-app-pg`: the app role's, which every API function reads (`WEBINY_PG_SECRET_ARN`).
 * - `supabase-migrator-pg`: the migrator role's, which only the schema setup reads
 *   (`WEBINY_PG_SETUP_SECRET_ARN`), with a role of its own (`ApiSchemaSetup`).
 *
 * The passwords come from the component's params and are kept encrypted in the Pulumi state. A
 * changed password reaches the secret on the next deploy, and the functions read it again after
 * their next failed login.
 */
export const ApiSupabaseSecrets = createAppModule({
    name: "ApiSupabaseSecrets",
    config(app: PulumiApp, { supabase }: ApiSupabaseSecretsParams) {
        const createSecret = (name: string, role: string, password: string, what: string) => {
            const secret = app.addResource(aws.secretsmanager.Secret, {
                name,
                config: {
                    description: `The Supabase password of ${what} (${role}).`,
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
    }
});
