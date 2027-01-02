import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createWorkers } from "../support/createWorkers.js";
import type { TestWorkers } from "../support/createWorkers.js";
import { PoolerCrash } from "../support/PoolerCrash.js";
import { renderPlanetScale } from "../support/renderPlanetScale.js";

describe("PgBouncer's errors on a PlanetScale storage", () => {
    const crash = new PoolerCrash();
    let workers: TestWorkers;

    beforeAll(async () => {
        const { extensions } = await renderPlanetScale();
        workers = await createWorkers({
            extensions,
            onPool: knex => crash.watch(knex)
        });
        // The setup connects as another role, on a connection pool of its own.
        vi.stubEnv("WEBINY_PG_SETUP_USER", "postgres");
        vi.stubEnv("WEBINY_PG_SETUP_PASSWORD", "postgres");
    });

    afterAll(async () => {
        await workers.close();
    });

    it("don't fail the setup Worker, which leaves the lost connection alone", async () => {
        crash.onNextQuery();
        const response = await workers.callSetup("/database");

        expect(response.status).toBe(200);
        expect(crash.count).toBe(1);
        expect(crash.usedAfterCrash).toEqual([]);
    });

    it("don't fail a request to the API, which leaves the lost connection alone", async () => {
        await workers.graphql("{ __typename }");
        crash.onNextQuery();
        const { response, body } = await workers.graphql("{ __typename }");

        expect(response.status).toBe(200);
        expect(body.errors).toBeUndefined();
        expect(crash.count).toBe(2);
        expect(crash.usedAfterCrash).toEqual([]);
    });
});
