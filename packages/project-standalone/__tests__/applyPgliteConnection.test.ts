import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { applyPgliteConnection } from "~/serve/applyPgliteConnection.js";

describe("applyPgliteConnection", () => {
    it("points the api at PGlite over a deployed server's settings from .env", () => {
        const env: NodeJS.ProcessEnv = {
            WEBINY_PG_HOST: "db.prod.example",
            WEBINY_PG_PORT: "5432",
            WEBINY_PG_USER: "app",
            WEBINY_PG_PASSWORD: "from-env",
            WEBINY_PG_DATABASE: "webiny",
            WEBINY_PG_SSL: "true",
            WEBINY_PG_CONNECTION_STRING: "postgres://app@db.prod.example/webiny",
            OTHER: "kept"
        };

        applyPgliteConnection(54321, env);

        expect(env).toEqual({
            WEBINY_PG_HOST: "127.0.0.1",
            WEBINY_PG_PORT: "54321",
            WEBINY_PG_USER: "postgres",
            WEBINY_PG_PASSWORD: "postgres",
            WEBINY_PG_DATABASE: "postgres",
            WEBINY_PG_POOL_MAX: "1",
            OTHER: "kept"
        });
    });
});
