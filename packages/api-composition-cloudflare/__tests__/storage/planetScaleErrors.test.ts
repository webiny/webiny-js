import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { SqlConnectionTypeBuildParam } from "@webiny/api-core-sql";
import { createRegisterBuildParamPlugin } from "@webiny/handler";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { PLANETSCALE_CONNECTION_TYPE } from "@webiny/planetscale/api/index.js";
import { PlanetScaleConnectionErrors } from "@webiny/planetscale/api/index.js";
import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createWorkers } from "../support/createWorkers.js";
import type { TestWorkers } from "../support/createWorkers.js";
import { PoolerCrash } from "../support/PoolerCrash.js";

// What `<Infra.Core.PlanetScale />` adds to a project's API.
const planetScale = [
    createRegisterBuildParamPlugin(ctx => {
        ctx.container.registerInstance(BuildParam, {
            key: SqlConnectionTypeBuildParam.forStorage().key,
            value: PLANETSCALE_CONNECTION_TYPE
        });
    }),
    createRegisterExtensionPlugin(ctx => PlanetScaleConnectionErrors.register(ctx.container))
];

describe("PgBouncer's errors on a PlanetScale storage", () => {
    const crash = new PoolerCrash();
    let workers: TestWorkers;

    beforeAll(async () => {
        workers = await createWorkers({
            extensions: planetScale,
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
