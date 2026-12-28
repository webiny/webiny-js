import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { BackgroundTasksLoop } from "@webiny/background-tasks-standalone/domain/BackgroundTasksLoop.js";
import { TaskRecoverInputHandler } from "@webiny/background-tasks-standalone/recovery/TaskRecoverInputHandler.js";
import { StorageCopyKeys } from "@webiny/tenant-manager/api/domain/StorageCopyKeys.js";
import { Extension as TenantManagerExtension } from "@webiny/tenant-manager/api/Extension.js";
import { unwrap } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/cmsContent.js";
import { createCopyProbe } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/copyProbe.js";
import { MoveDriver } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/MoveDriver.js";
import { createMultiStorageServer } from "../createMultiStorageServer.js";
import type { MultiStorageServer } from "../createMultiStorageServer.js";
import { startPglite } from "../createMultiStorageServer.js";
import type { StartedPglite } from "../createMultiStorageServer.js";
import { admin } from "../installAndLogIn.js";
import { installAndLogIn } from "../installAndLogIn.js";
import { LOGIN } from "../installAndLogIn.js";

const PG = "pg-1";

const tenantManager = createRegisterExtensionPlugin(({ container }) => {
    TenantManagerExtension.register(container);
});

const actions = {
    /* What a server does with its tasks when it's asked to stop. */
    stopTasks: (scope: TenantScope.Interface) => scope.resolve(BackgroundTasksLoop).stop(10_000),
    /* What it does shortly after it started. */
    recoverTasks: (scope: TenantScope.Interface) => {
        const handler = scope.resolve(TaskRecoverInputHandler);
        return handler.execute({} as never, async () => {
            throw new Error("The recovery is the last handler.");
        });
    },
    getPlace: (scope: TenantScope.Interface, { copyId }: { copyId: string }) => {
        const store = scope.resolve(GlobalKeyValueStore);
        return unwrap(store.get<{ place: unknown }>(StorageCopyKeys.place(copyId)));
    }
};

describe("a copy of a tenant on a server that is restarted", () => {
    let databases: Record<string, StartedPglite>;
    let server: MultiStorageServer;

    const startServer = () => {
        return createMultiStorageServer({
            defaultStorage: "pglite",
            extraStorages: [PG],
            databases,
            extensions: [createCopyProbe(actions), tenantManager]
        });
    };
    const driverAs = (token: string) => {
        return new MoveDriver(async (query, variables) => {
            const { body } = await server.graphql(query, variables, { token });
            expect(body.errors).toBeUndefined();
            return body.data;
        });
    };

    beforeEach(async () => {
        databases = { default: await startPglite(), [PG]: await startPglite() };
        server = await startServer();
    });

    afterEach(async () => {
        await server.close();
        for (const database of Object.values(databases)) {
            await database.stop();
        }
    });

    it("continues on the new server from where it was", async () => {
        const driver = driverAs(await installAndLogIn(server));
        await driver.createTenant("moving", "default");
        await driver.run("write", { tenant: "moving" });
        await driver.run("writeData", { tenant: "moving" });

        const { data: started } = await driver.copy("moving", PG);
        // The target's only connection is taken, so the copy can't be finished yet.
        const held = await databases[PG].knex.transaction();
        const stopping = driver.run("stopTasks", { tenant: "root" });
        await new Promise(resolve => setTimeout(resolve, 300));
        await held.rollback();
        await stopping;
        const { place } = await driver.run("getPlace", { tenant: "root", copyId: started.id });
        expect(place).toBeTruthy();
        expect((await driver.getCopy("moving")).status).toBe("copying");
        await server.close();

        server = await startServer();
        const login = { email: admin.email, password: admin.password };
        const { body } = await server.graphql(LOGIN, login);
        const restarted = driverAs(body.data.selfHostedAuthLogin.data.token);
        const recovered = await restarted.run("recoverTasks", { tenant: "root" });
        expect(recovered).toMatchObject({ resumed: 1, failed: 0 });

        await expect
            .poll(async () => (await restarted.getCopy("moving")).status, { timeout: 15_000 })
            .toBe("copied");
        expect((await restarted.getCopy("moving")).id).toBe(started.id);
        expect((await restarted.switch("moving", started.id)).error).toBeNull();
        expect(await restarted.run("readData", { tenant: "moving", storage: PG })).toEqual(
            await restarted.run("readData", { tenant: "moving", storage: "default" })
        );
    });
});
