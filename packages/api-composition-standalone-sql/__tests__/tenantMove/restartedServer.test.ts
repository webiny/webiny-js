import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { BackgroundTasksLoop } from "@webiny/background-tasks-standalone/domain/BackgroundTasksLoop.js";
import { TaskRecoverInputHandler } from "@webiny/background-tasks-standalone/recovery/TaskRecoverInputHandler.js";
import { Extension as TenantManagerExtension } from "@webiny/tenant-manager/api/Extension.js";
import { createCopyProbe } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/copyProbe.js";
import { MoveDriver } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/MoveDriver.js";
import { moveActions } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/moveProbe.js";
import { createMultiStorageServer } from "../createMultiStorageServer.js";
import type { MultiStorageServer } from "../createMultiStorageServer.js";
import { startPglite } from "../createMultiStorageServer.js";
import type { StartedPglite } from "../createMultiStorageServer.js";
import { admin } from "../installAndLogIn.js";
import { installAndLogIn } from "../installAndLogIn.js";
import { LOGIN } from "../installAndLogIn.js";

const PG = "pg-1";
const MOVED = "moving";

const tenantManager = createRegisterExtensionPlugin(({ container }) => {
    TenantManagerExtension.register(container);
});

const actions = {
    ...moveActions,
    /* What a server does with its tasks when it's asked to stop. */
    stopTasks: (scope: TenantScope.Interface) => scope.resolve(BackgroundTasksLoop).stop(10_000),
    /* What it does shortly after it started. */
    recoverTasks: (scope: TenantScope.Interface) => {
        const handler = scope.resolve(TaskRecoverInputHandler);
        return handler.execute({} as never, async () => {
            throw new Error("The recovery is the last handler.");
        });
    }
};

describe("a tenant that is moved while the server is restarted", () => {
    let databases: Record<string, StartedPglite>;
    let server: MultiStorageServer;
    let driver: MoveDriver;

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

    /* As when it's deployed: the old one hands its tasks back, and the new one takes them over. */
    const restartServer = async (minutesLater = 0): Promise<MoveDriver> => {
        await server.close();
        server = await startServer();
        const { email, password } = admin;
        const { body } = await server.graphql(LOGIN, { email, password });
        const restarted = driverAs(body.data.selfHostedAuthLogin.data.token);
        // Not any earlier: starting a server resets the clock.
        vi.setSystemTime(Date.now() + minutesLater * 60_000);
        const recovered = await restarted.run("recoverTasks", { tenant: "root" });
        expect(recovered).toMatchObject({ resumed: 1, failed: 0 });
        return restarted;
    };
    const waitForRound = async (driver: MoveDriver, count: number) => {
        await expect
            .poll(async () => (await driver.findMove(MOVED)).roundCount, { timeout: 15_000 })
            .toBe(count);
    };

    beforeEach(async () => {
        databases = { default: await startPglite(), [PG]: await startPglite() };
        server = await startServer();
        driver = driverAs(await installAndLogIn(server));
        await driver.createTenant(MOVED, "default");
        await driver.run("write", { tenant: MOVED });
        await driver.run("writeData", { tenant: MOVED });
    });

    afterEach(async () => {
        vi.useRealTimers();
        await server.close();
        for (const database of Object.values(databases)) {
            await database.stop();
        }
    });

    it("goes on copying on the new server from where it was", async () => {
        const { data: started } = await driver.move(MOVED, PG);
        // The target's only connection is taken, so the copy can't be finished yet.
        const held = await databases[PG].knex.transaction();
        const stopping = driver.run("stopTasks", { tenant: "root" });
        await new Promise(resolve => setTimeout(resolve, 300));
        await held.rollback();
        await stopping;
        expect(await driver.run("hasMovePlace", { tenant: "root", id: MOVED })).toBe(true);
        expect(await driver.findMove(MOVED)).toMatchObject({
            status: "running",
            switchedOn: null
        });

        const restarted = await restartServer();

        await waitForRound(restarted, 1);
        expect(await restarted.findMove(MOVED)).toMatchObject({ id: started.id, error: null });
        expect(await restarted.getEntryStorage(MOVED)).toBe(PG);
        expect(await restarted.run("readData", { tenant: MOVED, storage: PG })).toEqual(
            await restarted.run("readData", { tenant: MOVED, storage: "default" })
        );
    });

    it("goes on catching up on the new server", async () => {
        const { data: started } = await driver.move(MOVED, PG);
        await waitForRound(driver, 1);
        await driver.run("stopTasks", { tenant: "root" });
        await driver.run("createEntry", { tenant: MOVED, storage: "default", id: "late" });

        // A task that waits stays claimed until it's due, and a minute longer.
        const restarted = await restartServer(2);

        await waitForRound(restarted, 2);
        expect(await restarted.findMove(MOVED)).toMatchObject({
            id: started.id,
            status: "running",
            error: null
        });
        const { latest } = await restarted.run("list", { tenant: MOVED });
        expect(latest).toContain("late#0001");
    });
});
