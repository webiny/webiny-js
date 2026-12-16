import type { CreateLambdaPgConnectionOptions } from "./createLambdaPgConnection.js";

type Env = Record<string, string | undefined>;

/*
 * Settings the schema setup may connect with instead of the API's (besides the host). A database the
 * API reaches through a transaction-mode pooler needs them: the setup holds one session for the whole
 * setup, which such a pooler doesn't keep, so it connects elsewhere (another port), and it may log in
 * as the role that owns the schema rather than as the API's.
 */
const SETUP_OVERRIDES = [
    "WEBINY_PG_SETUP_PORT",
    "WEBINY_PG_SETUP_USER",
    "WEBINY_PG_SETUP_PASSWORD",
    "WEBINY_PG_SETUP_SECRET_ARN"
] as const;

/**
 * How the schema setup connects: the API's `WEBINY_PG_*` settings (`env`), with these replaced when
 * they're set:
 * - the host: `WEBINY_PG_SETUP_HOST`, else `WEBINY_PG_WRITER_HOST` (the cluster's writer, not the
 *   RDS Proxy), else the API's `WEBINY_PG_HOST`;
 * - the port: `WEBINY_PG_SETUP_PORT`;
 * - the user: `WEBINY_PG_SETUP_USER`;
 * - the password: `WEBINY_PG_SETUP_PASSWORD` (local runs) or the secret `WEBINY_PG_SETUP_SECRET_ARN`.
 *   Either one replaces both of the API's password settings, so the setup never logs in as its own
 *   user with the API's password.
 *
 * With none of them set, the setup connects as the API does, on the writer host, as before these
 * settings existed. Port, user and password can't be combined with `WEBINY_PG_CONNECTION_STRING`,
 * whose own would win.
 */
export const getSchemaSetupPgConnectionOptions = (
    env: Env = process.env
): Required<Pick<CreateLambdaPgConnectionOptions, "env">> &
    Pick<CreateLambdaPgConnectionOptions, "host"> => {
    const host = env.WEBINY_PG_SETUP_HOST || env.WEBINY_PG_WRITER_HOST || env.WEBINY_PG_HOST;

    const overrides = SETUP_OVERRIDES.filter(name => !!env[name]);
    if (!overrides.length) {
        return { env, host };
    }

    if (env.WEBINY_PG_CONNECTION_STRING) {
        throw new Error(
            `${overrides.join(", ")} can't be combined with WEBINY_PG_CONNECTION_STRING. ` +
                "Set the API's connection with WEBINY_PG_HOST, WEBINY_PG_PORT and WEBINY_PG_USER instead."
        );
    }

    const setupEnv: Env = { ...env };
    if (env.WEBINY_PG_SETUP_PORT) {
        setupEnv.WEBINY_PG_PORT = env.WEBINY_PG_SETUP_PORT;
    }
    if (env.WEBINY_PG_SETUP_USER) {
        setupEnv.WEBINY_PG_USER = env.WEBINY_PG_SETUP_USER;
    }
    if (env.WEBINY_PG_SETUP_PASSWORD || env.WEBINY_PG_SETUP_SECRET_ARN) {
        setupEnv.WEBINY_PG_PASSWORD = env.WEBINY_PG_SETUP_PASSWORD || undefined;
        setupEnv.WEBINY_PG_SECRET_ARN = env.WEBINY_PG_SETUP_SECRET_ARN || undefined;
    }
    return { env: setupEnv, host };
};
