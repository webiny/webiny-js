type Env = Record<string, string | undefined>;

/**
 * The database user the schema setup logs in as, compared with the user the API's requests log in
 * as. The setup sets `idle_session_timeout` on its own user (`ALTER ROLE CURRENT_USER`) only when
 * it's the API's: on another user the setting wouldn't reach the API's sessions.
 */
export class SchemaSetupUser {
    private constructor(private readonly sameAsApi: boolean) {}

    /** The API's own user: a connection that logs in as the API does. */
    public static apiUser(): SchemaSetupUser {
        return new SchemaSetupUser(true);
    }

    /**
     * The user the setup's `WEBINY_PG_*` settings log in as: the API's, unless
     * `WEBINY_PG_SETUP_USER` names another user than the API's `WEBINY_PG_USER`. Its own port or
     * password alone doesn't make it another user.
     */
    public static fromEnv(env: Env = process.env): SchemaSetupUser {
        const setupUser = env.WEBINY_PG_SETUP_USER;
        return new SchemaSetupUser(!setupUser || setupUser === env.WEBINY_PG_USER);
    }

    public isApiUser(): boolean {
        return this.sameAsApi;
    }
}
