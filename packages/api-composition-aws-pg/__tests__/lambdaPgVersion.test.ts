import { afterEach, describe, expect, it, vi } from "vitest";
import {
    ASSUMED_PG_VERSION,
    createLambdaPgConnection
} from "~/connection/createLambdaPgConnection.js";

describe("the Lambda Postgres connection's server version", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("is set up front, so a cold start doesn't ask the server for it before its first query", async () => {
        vi.stubEnv("WEBINY_PG_HOST", "127.0.0.1");
        vi.stubEnv("WEBINY_PG_USER", "webiny_app");
        vi.stubEnv("WEBINY_PG_DATABASE", "postgres");
        vi.stubEnv("WEBINY_PG_PASSWORD", "not-used");

        const knex = createLambdaPgConnection();
        try {
            // Knex runs `select version()` on a new connection only while this is unset.
            expect((knex.client as { version?: string }).version).toBe(ASSUMED_PG_VERSION);
        } finally {
            await knex.destroy();
        }
    });
});
