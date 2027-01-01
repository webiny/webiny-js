import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { BackgroundTasksLoop } from "@webiny/background-tasks-standalone/domain/BackgroundTasksLoop.js";
import { TaskClaimKeys } from "@webiny/background-tasks-standalone/domain/TaskClaimKeys.js";
import { TaskRecoverInputHandler } from "@webiny/background-tasks-standalone/recovery/TaskRecoverInputHandler.js";
import { ScheduledActionRecoverInputHandler } from "@webiny/api-composition-standalone/scheduler/ScheduledActionRecoverInputHandler.js";
import { unwrap } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/cmsContent.js";
import { createCopyProbe } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/copyProbe.js";
import { MoveDriver } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/MoveDriver.js";
import { createMovedWorkProbe } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/movedWorkProbe.js";
import type { MovedWorkProbe } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/movedWorkProbe.js";
import { createMultiStorageServer } from "../createMultiStorageServer.js";
import type { MultiStorageServer } from "../createMultiStorageServer.js";
import { startPglite } from "../createMultiStorageServer.js";
import type { StartedPglite } from "../createMultiStorageServer.js";
import { admin } from "../installAndLogIn.js";
import { installAndLogIn } from "../installAndLogIn.js";
import { LOGIN } from "../installAndLogIn.js";

const SOURCE = "default";
const TARGET = "pg-1";
const MOVED = "moved";

const isLast = async () => {
    throw new Error("The recovery is the last handler.");
};

/* What the server does by itself, on timers that don't run in tests. */
const serverActions = {
    recoverTasks: (root: TenantScope.Interface) => {
        return root.resolve(TaskRecoverInputHandler).execute({} as never, isLast);
    },
    recoverSchedules: (root: TenantScope.Interface) => {
        return root.resolve(ScheduledActionRecoverInputHandler).execute({} as never, isLast);
    },
    stopTasks: (root: TenantScope.Interface) => root.resolve(BackgroundTasksLoop).stop(10_000),
    /* As if the server that had it stopped a while ago. */
    expireClaim: async (root: TenantScope.Interface, { id }: { id: string }) => {
        const key = TaskClaimKeys.claim(MOVED, id);
        const options = { scope: TaskClaimKeys.SCOPE };
        await unwrap(root.resolve(GlobalKeyValueStore).delete(key, options));
    }
};

describe("the work of a tenant that is being moved on a server", () => {
    let databases: Record<string, StartedPglite>;
    let probe: MovedWorkProbe;
    let server: MultiStorageServer;
    let driver: MoveDriver;

    const startServer = () => {
        return createMultiStorageServer({
            defaultStorage: "pglite",
            extraStorages: [TARGET],
            databases,
            extensions: [
                createCopyProbe({ ...probe.actions, ...serverActions } as never),
                probe.extension
            ]
        });
    };
    const signedInAs = (token: string) => {
        return new MoveDriver(async (query, variables) => {
            const { body } = await server.graphql(query, variables, { token });
            expect(body.errors).toBeUndefined();
            return body.data;
        });
    };
    const inTenant = (action: string, args: object = {}) => {
        return driver.run(action, { tenant: MOVED, ...args });
    };
    const inRoot = (action: string, args: object = {}) => {
        return driver.run(action, { tenant: "root", id: MOVED, ...args });
    };
    const copy = () => driver.run("copy", { tenant: MOVED, source: SOURCE, target: TARGET });
    const switchTenant = async () => {
        await inRoot("beginCatchUp", { source: SOURCE, target: TARGET });
        const settings = { storage: TARGET };
        await driver.run("setTenant", { tenant: MOVED, settings });
    };
    const nextRound = async (seconds = 60) => {
        await inRoot("passTime", { seconds });
        return inRoot("runRound");
    };
    const listWritten = async (prefix: string): Promise<string[]> => {
        const { latest } = await inTenant("list", { storage: TARGET });
        return latest.filter((id: string) => id.startsWith(prefix)).sort();
    };
    const isPublished = async (): Promise<boolean> => {
        const { published } = await inTenant("list", { storage: TARGET });
        return published.includes("plain#0001");
    };
    /* Holds the task's next run in its middle. */
    const holdNextRun = () => {
        const { hooks } = probe;
        const held = Promise.withResolvers<void>();
        const reached = new Promise<void>(resolve => {
            hooks.duringRun = async () => {
                hooks.duringRun = null;
                resolve();
                await held.promise;
            };
        });
        return { reached, release: held.resolve };
    };

    beforeEach(async () => {
        databases = { [SOURCE]: await startPglite(), [TARGET]: await startPglite() };
        probe = createMovedWorkProbe();
        server = await startServer();
        driver = signedInAs(await installAndLogIn(server));
        await driver.run("createTenant", { tenant: MOVED, storage: SOURCE });
        await inTenant("write");
    });

    afterEach(async () => {
        vi.useRealTimers();
        await server.close();
        for (const database of Object.values(databases)) {
            await database.stop();
        }
    });

    it("keeps catching up while a task from before the switch runs, and finishes the task", async () => {
        const run = holdNextRun();
        const id: string = await inTenant("startTask", { prefix: "item", items: 3 });
        await run.reached;
        await copy();
        await switchTenant();
        await inRoot("runRound");

        // Far longer than a function on Lambda could run.
        expect((await nextRound(3600)).status).toBe("waiting");
        expect(await nextRound(3600)).toMatchObject({ status: "waiting", report: { changes: {} } });

        run.release();
        const onSource = () => inTenant("getTask", { id, storage: SOURCE });
        await expect.poll(async () => (await onSource()).logs).toEqual(["Wrote 1."]);
        // Its next run has to be waiting by now.
        await new Promise(resolve => setTimeout(resolve, 500));
        expect(await listWritten("item")).toEqual(["item-1#0001"]);
        await nextRound();
        expect(await listWritten("item")).toEqual(["item-1#0001", "item-1-late#0001"]);

        const getStatus = async () => (await inTenant("getTask", { id })).taskStatus;
        await expect.poll(getStatus, { timeout: 20_000 }).toBe("success");
        const written = ["item-1#0001", "item-1-late#0001", "item-2#0001", "item-3#0001"];
        expect(await listWritten("item")).toEqual(written.sort());
        expect((await inTenant("getTask", { id })).iterations).toBe(3);
        expect((await nextRound()).status).toBe("finished");
    });

    it("takes a task over on a new server only once what it did has arrived", async () => {
        const run = holdNextRun();
        const id: string = await inTenant("startTask", { prefix: "item", items: 2 });
        await run.reached;
        await copy();
        await switchTenant();
        run.release();
        const onSource = () => inTenant("getTask", { id, storage: SOURCE });
        await expect.poll(async () => (await onSource()).logs).toEqual(["Wrote 1."]);
        await inRoot("stopTasks");
        await inRoot("expireClaim", { id });
        await server.close();

        server = await startServer();
        const { email, password } = admin;
        const { body } = await server.graphql(LOGIN, { email, password });
        driver = signedInAs(body.data.selfHostedAuthLogin.data.token);
        // More often than it takes over a task that saves nothing.
        for (let sweep = 0; sweep < 5; sweep++) {
            expect(await inRoot("recoverTasks")).toMatchObject({ resumed: 0, failed: 0 });
        }

        await nextRound();
        expect(await inRoot("recoverTasks")).toMatchObject({ resumed: 1, failed: 0 });
        const getStatus = async () => (await inTenant("getTask", { id })).taskStatus;
        await expect.poll(getStatus, { timeout: 10_000 }).toBe("success");
        const written = ["item-1#0001", "item-1-late#0001", "item-2#0001"];
        expect(await listWritten("item")).toEqual(written.sort());
    });

    it("doesn't run a task again that finished on the old storage and deleted itself", async () => {
        const run = holdNextRun();
        const id: string = await inTenant("startTask", { prefix: "item", items: 1 });
        await run.reached;
        await copy();
        await switchTenant();
        // The run goes on after the round has read it.
        await inRoot("runRound");
        run.release();
        const onSource = () => inTenant("getTask", { id, storage: SOURCE });
        await expect.poll(async () => (await onSource()).taskStatus).toBe("success");
        await inTenant("deleteTask", { id, storage: SOURCE });
        await inRoot("expireClaim", { id });

        // Here it's still unfinished.
        expect((await inTenant("getTask", { id })).taskStatus).toBe("running");
        expect(await inRoot("recoverTasks")).toMatchObject({ resumed: 0, failed: 0 });
        await nextRound();
        expect(await inRoot("recoverTasks")).toMatchObject({ resumed: 0, failed: 0 });
        expect(await listWritten("item")).toEqual(["item-1#0001", "item-1-late#0001"]);
    });

    it("publishes what was scheduled during the copy, after the first round", async () => {
        await copy();
        await inTenant("schedulePublish", { id: "plain", inMs: 70_000 });
        await switchTenant();

        // Now it's due, and the server runs everything that is due once a minute.
        vi.setSystemTime(Date.now() + 71_000);
        expect(await inRoot("recoverSchedules")).toMatchObject({ failedTenants: [] });
        await inRoot("recoverSchedules");
        expect(await isPublished()).toBe(false);

        await inRoot("runRound");
        expect(await inRoot("recoverSchedules")).toMatchObject({ recovered: 1 });
        expect(await isPublished()).toBe(true);
        expect(await inRoot("recoverSchedules")).toMatchObject({ recovered: 0 });
    });

    it("doesn't publish at the old time what was postponed on the old storage after a round", async () => {
        const publish = { id: "plain", storage: SOURCE };
        await inTenant("schedulePublish", { ...publish, inMs: 70_000 });
        await copy();
        await switchTenant();
        await inRoot("runRound");
        await inTenant("schedulePublish", { ...publish, inMs: 3_600_000 });

        vi.setSystemTime(Date.now() + 71_000);
        expect(await inRoot("recoverSchedules")).toMatchObject({ failedTenants: [] });
        expect(await isPublished()).toBe(false);
        await inRoot("runRound");
        await inRoot("recoverSchedules");
        expect(await isPublished()).toBe(false);

        vi.setSystemTime(Date.now() + 3_600_000);
        await inRoot("recoverSchedules");
        expect(await isPublished()).toBe(true);
    });

    it("doesn't publish what was canceled on the old storage after a round", async () => {
        const publish = { id: "plain", inMs: 70_000, storage: SOURCE };
        const id: string = await inTenant("schedulePublish", publish);
        await copy();
        await switchTenant();
        await inRoot("runRound");
        await inTenant("cancelPublish", { id, storage: SOURCE });

        vi.setSystemTime(Date.now() + 71_000);
        expect(await inRoot("recoverSchedules")).toMatchObject({ failedTenants: [] });
        expect(await isPublished()).toBe(false);
        await inRoot("runRound");
        expect(await inRoot("recoverSchedules")).toMatchObject({ recovered: 0 });
        expect(await isPublished()).toBe(false);
    });
});
