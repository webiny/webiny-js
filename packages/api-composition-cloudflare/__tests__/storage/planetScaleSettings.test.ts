import { createPgConnection } from "@webiny/api-storage-pg";
import { createPgTenantStorages } from "@webiny/api-storage-pg";
import { ApiObjectCount } from "@webiny/project-extensions-cloudflare";
import type { WorkerSettings } from "@webiny/project-extensions-cloudflare";
import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { PgSettings } from "~/index.js";
import { ObjectCount } from "~/setup/ObjectCount.js";
import { createWorkers } from "../support/createWorkers.js";
import type { TestWorkers } from "../support/createWorkers.js";
import { renderPlanetScale } from "../support/renderPlanetScale.js";

type PlanetScaleProject = Awaited<ReturnType<typeof renderPlanetScale>>;

const SETTINGS = /^WEBINY_(PG_|TENANT_STORAGES)/;

// Gives the next Worker these settings, and none that another one had.
const useSettings = ({ variables, secrets }: WorkerSettings) => {
    for (const name of Object.keys(process.env)) {
        if (SETTINGS.test(name)) {
            vi.stubEnv(name, undefined);
        }
    }
    for (const [name, value] of Object.entries({ ...variables, ...secrets })) {
        vi.stubEnv(name, value);
    }
};

const getLogin = (settings: PgSettings) => {
    return `${settings.WEBINY_PG_USER}:${settings.WEBINY_PG_PASSWORD}@${settings.WEBINY_PG_PORT}`;
};

const APP = "webiny_app.abc123def456:app-password@6432";
const MIGRATOR = "webiny_migrator.abc123def456:migrator-password@5432";

describe("the settings of a PlanetScale storage", () => {
    const logins = new Set<string>();
    let project: PlanetScaleProject;
    let workers: TestWorkers;

    beforeAll(async () => {
        project = await renderPlanetScale();
        workers = await createWorkers({
            extensions: project.extensions,
            onConnect: (settings, local) => {
                logins.add(getLogin(settings));
                return { ...settings, ...local, WEBINY_PG_SSL: "false" };
            }
        });
    });

    afterAll(async () => {
        await workers.close();
    });

    const withoutTenantStorages = ({ variables, secrets }: WorkerSettings): WorkerSettings => {
        const { WEBINY_TENANT_STORAGES, ...rest } = secrets;
        expect(WEBINY_TENANT_STORAGES).toBeDefined();
        return { variables, secrets: rest };
    };

    it("make the setup Worker set the schema up as the migrator, on the direct port", async () => {
        const settings = withoutTenantStorages(project.databases.getSetupSettings());
        useSettings(settings);
        const response = await workers.callSetup("/database");

        expect(response.status).toBe(200);
        expect([...logins].sort()).toEqual([APP, MIGRATOR]);
    });

    it("make the API answer as the app role, through PgBouncer only", async () => {
        const settings = withoutTenantStorages(project.databases.getApiSettings());
        useSettings(settings);
        logins.clear();
        const { response, body } = await workers.graphql("{ __typename }");

        expect(response.status).toBe(200);
        expect(body.errors).toBeUndefined();
        expect([...logins]).toEqual([APP]);
    });

    it("are read for a tenant storage too, with a setup connection for the setup Worker only", async () => {
        const open = ({ secrets }: WorkerSettings) => {
            const [storage] = createPgTenantStorages({
                ids: ["s1"],
                env: secrets,
                connect: settings => createPgConnection({ env: settings })
            });
            return storage.knex.client;
        };

        const api = open(project.databases.getApiSettings());
        expect(api.config.connection).toMatchObject({
            host: "aws-eu-central-1-2.pg.psdb.cloud",
            port: 6432,
            user: "webiny_s1_app.abc123def456",
            password: "app-password"
        });
        expect(api.pool.max).toBe(5);

        const [apiEntry] = JSON.parse(
            project.databases.getApiSettings().secrets.WEBINY_TENANT_STORAGES
        );
        const [setupEntry] = JSON.parse(
            project.databases.getSetupSettings().secrets.WEBINY_TENANT_STORAGES
        );
        expect(Object.keys(apiEntry.connection).join()).not.toContain("SETUP");
        expect(setupEntry.connection.WEBINY_PG_SETUP_USER).toBe("webiny_s1_migrator.abc123def456");
    });

    it("count as many API objects as the setup Worker picks", () => {
        for (const env of [{}, { WEBINY_API_OBJECT_COUNT: "12" }]) {
            expect(ApiObjectCount.fromEnv(env).count).toBe(ObjectCount.fromEnv(env));
        }
        const tooMany = { WEBINY_API_OBJECT_COUNT: "13" };
        expect(() => ObjectCount.fromEnv(tooMany)).toThrow();
        expect(() => ApiObjectCount.fromEnv(tooMany)).toThrow();
    });
});
