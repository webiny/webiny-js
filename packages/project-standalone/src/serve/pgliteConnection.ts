// PGlite accepts any credentials and serves one connection at a time. The connection factory still
// requires credentials to be set.
export const PGLITE_CONNECTION: Record<string, string> = {
    WEBINY_PG_HOST: "127.0.0.1",
    WEBINY_PG_USER: "postgres",
    WEBINY_PG_PASSWORD: "postgres",
    WEBINY_PG_DATABASE: "postgres",
    WEBINY_PG_POOL_MAX: "1"
};
