import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PgPoolSettings } from "~/storage/PgPoolSettings.js";

describe("PgPoolSettings", () => {
    it("has up to five connections, and none while idle", () => {
        const settings = PgPoolSettings.withDefaults({ WEBINY_PG_HOST: "db" });
        expect(settings).toEqual({
            WEBINY_PG_HOST: "db",
            WEBINY_PG_POOL_MAX: "5",
            WEBINY_PG_POOL_MIN: "0"
        });
    });

    it("takes the project's maximum, but never its minimum", () => {
        const settings = PgPoolSettings.withDefaults({
            WEBINY_PG_POOL_MAX: "8",
            WEBINY_PG_POOL_MIN: "2"
        });
        expect(settings).toEqual({ WEBINY_PG_POOL_MAX: "8", WEBINY_PG_POOL_MIN: "0" });
    });
});
