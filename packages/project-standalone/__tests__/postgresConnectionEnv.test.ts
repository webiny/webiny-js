import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { toPostgresConnectionEnv } from "@webiny/project-extensions-standalone/extensions/index.js";

const server = { host: "pg.internal", port: 5433, user: "u", password: "p", database: "app" };

describe("toPostgresConnectionEnv", () => {
    it("asks for TLS when `ssl` is an empty object", () => {
        const env = toPostgresConnectionEnv({ ...server, ssl: {} });

        expect(env.WEBINY_PG_SSL).toBe("true");
    });

    it("passes the TLS settings of an `ssl` object, and nothing more", () => {
        const env = toPostgresConnectionEnv({
            ...server,
            ssl: { rejectUnauthorized: false, ca: "/certs/ca.pem" }
        });

        expect(env.WEBINY_PG_SSL_REJECT_UNAUTHORIZED).toBe("false");
        expect(env.WEBINY_PG_SSL_CA).toBe("/certs/ca.pem");
        expect(env.WEBINY_PG_SSL).toBeUndefined();
    });

    it("passes `ssl: false` and sets nothing without `ssl`", () => {
        expect(toPostgresConnectionEnv({ ...server, ssl: false }).WEBINY_PG_SSL).toBe("false");
        expect(Object.keys(toPostgresConnectionEnv(server)).some(key => key.includes("SSL"))).toBe(
            false
        );
    });
});
