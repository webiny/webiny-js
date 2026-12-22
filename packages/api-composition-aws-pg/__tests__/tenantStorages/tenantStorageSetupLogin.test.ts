import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { BuildParamsFeature } from "@webiny/api-core/features/buildParams/feature.js";
import { createAwsPgTenantStorages, SqlSchemaSetupConnection } from "~/index.js";

/**
 * A storage whose entry in `WEBINY_TENANT_STORAGES` carries its own schema (`WEBINY_PG_SCHEMA`) and
 * its schema setup's own login (`WEBINY_PG_SETUP_*`), as an external storage's provider writes it:
 * the setup connects as the default storage's does with the same settings.
 */

const envWith = (storages: Array<Record<string, unknown>>) => ({
    WEBINY_TENANT_STORAGES: JSON.stringify(storages)
});

const storage = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    label: `Storage ${id}`,
    type: "postgres",
    connection: {},
    ...extra
});

describe("createAwsPgTenantStorages — a storage with its own schema and setup login", () => {
    it("sets a storage up with its entry's own schema and setup login, as the default storage's WEBINY_PG_SETUP_* do", async () => {
        const root = new Container();
        BuildParamsFeature.register(root);
        const pooled = storage("pooled", {
            connection: {
                WEBINY_PG_HOST: "pooler.example.com",
                WEBINY_PG_PORT: "6543",
                WEBINY_PG_USER: "s1_app.ref",
                WEBINY_PG_DATABASE: "postgres",
                WEBINY_PG_SECRET_ARN: "arn:aws:secretsmanager:eu-west-1:000000000000:secret:app",
                WEBINY_PG_SCHEMA: "webiny_s1",
                WEBINY_PG_SETUP_PORT: "5432",
                WEBINY_PG_SETUP_USER: "s1_migrator.ref",
                // A local run's password, so reading the settings doesn't reach Secrets Manager.
                WEBINY_PG_SETUP_PASSWORD: "migrator-password"
            }
        });
        await createAwsPgTenantStorages({ env: envWith([pooled]) }).register(root);

        const [connection] = root.resolveAll(SqlSchemaSetupConnection);
        expect(connection.schema?.toString()).toBe("webiny_s1");
        // Another user than the storage's API: the setup leaves the roles' settings alone.
        expect(connection.user.isApiUser()).toBe(false);
        // The API and the setup reach the same host: nothing to wait for.
        expect(connection.openApi).toBeUndefined();

        const setup = connection.open();
        try {
            const settings = await (
                setup.client.config.connection as () => Promise<Record<string, unknown>>
            )();
            expect(settings).toMatchObject({
                host: "pooler.example.com",
                port: 5432,
                user: "s1_migrator.ref",
                password: "migrator-password",
                database: "postgres",
                options: "-c search_path=webiny_s1"
            });
        } finally {
            await setup.destroy();
        }
    });
});
