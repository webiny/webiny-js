type Env = Record<string, string | undefined>;

/*
 * The settings the schema setup may connect with instead of the storage's own `WEBINY_PG_*` ones,
 * each replacing the setting it is named after. A database the API reaches through a
 * transaction-mode pooler needs them: the setup holds one session for the whole setup, which such a
 * pooler doesn't keep, so it connects elsewhere (another host or port), and it may log in as the
 * role that owns the schema rather than as the API's. The AWS handler reads the same names, with a
 * secret in place of the password (`@webiny/api-composition-aws-pg`).
 */
const SETUP_VARS = {
    WEBINY_PG_SETUP_HOST: "WEBINY_PG_HOST",
    WEBINY_PG_SETUP_PORT: "WEBINY_PG_PORT",
    WEBINY_PG_SETUP_USER: "WEBINY_PG_USER",
    WEBINY_PG_SETUP_PASSWORD: "WEBINY_PG_PASSWORD"
} as const;

/**
 * How the default storage's schema setup connects on a server: the storage's `WEBINY_PG_*` settings
 * (`env`), with `WEBINY_PG_SETUP_HOST`, `_PORT`, `_USER` and `_PASSWORD` replacing the host, port,
 * user and password when they're set. Everything else (database, TLS, schema, timeouts) stays the
 * storage's. `undefined` when none of them is set: the setup runs on the storage's own connection.
 *
 * They can't be combined with `WEBINY_PG_CONNECTION_STRING`, whose own host, port, user and password
 * would win.
 */
export function readPgSchemaSetupEnv(env: Env = process.env): Env | undefined {
    const setupVars = Object.keys(SETUP_VARS).filter(name => !!env[name]);
    if (setupVars.length === 0) {
        return undefined;
    }

    if (env.WEBINY_PG_CONNECTION_STRING) {
        throw new Error(
            `${setupVars.join(", ")} can't be combined with WEBINY_PG_CONNECTION_STRING. ` +
                "Set the storage's connection with WEBINY_PG_HOST, WEBINY_PG_PORT and WEBINY_PG_USER instead."
        );
    }

    const setupEnv: Env = { ...env };
    for (const [setupVar, storageVar] of Object.entries(SETUP_VARS)) {
        if (env[setupVar]) {
            setupEnv[storageVar] = env[setupVar];
        }
    }
    return setupEnv;
}
