import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createGraphql } from "../../tenantStorages/pgTenantStorage.js";
import type { MoveBackend } from "./MoveBackend.js";
import { MoveDriver } from "./MoveDriver.js";

const MOVED = "moved";
const ARTICLES = ["plain", "revisions", "unpublished", "expiring"];
/* More than the few whose copies are read one by one. */
const PAGE_OF_TENANTS = [MOVED, ...Array.from({ length: 20 }, (_, index) => `other-${index}`)];

/* Moving a tenant in the Tenant Manager, with a task that runs on Lambda. */
export const describeTenantMoveContract = (
    name: string,
    start: () => Promise<MoveBackend>
): void => {
    describe(`moving a tenant to another storage: ${name}`, () => {
        let backend: MoveBackend;
        let driver: MoveDriver;
        let folders: string[];

        const read = async (storage: string) => {
            const content = { articles: ARTICLES, folders };
            return {
                cms: await driver.run("read", { tenant: MOVED, storage, ...content }),
                data: await driver.run("readData", { tenant: MOVED, storage })
            };
        };
        const getStage = (copyId: string) => {
            return driver.run("getCopyStage", { tenant: "root", copyId });
        };
        const where = () => driver.run("where", { tenant: MOVED });
        const startCopy = () => driver.copy(MOVED, backend.target);
        const copyToEnd = async (): Promise<string> => {
            const { data } = await startCopy();
            const { handler, tasks } = backend;
            expect((await tasks.run(handler, tasks.takeLast())).status).toBe("done");
            return data.id;
        };

        beforeEach(async () => {
            backend = await start();
            const graphql = createGraphql(backend.handler);
            driver = new MoveDriver((query, variables) => graphql("root", query, variables));
            await driver.createTenant(MOVED, backend.source);
            folders = Object.values(await driver.run("write", { tenant: MOVED }));
            await driver.run("writeData", { tenant: MOVED });
        });

        afterEach(async () => {
            await backend.close();
        });

        it("copies in as many Lambda runs as it takes, and moves the tenant when root says so", async () => {
            const { source, target, handler, tasks } = backend;
            const before = await read(source);

            const { data: started, error } = await startCopy();
            expect(error).toBeNull();
            expect(started).toMatchObject({ tenantId: MOVED, source, target, status: "copying" });
            expect((await startCopy()).error.code).toBe("TenantManager/StorageCopy/Running");
            expect((await driver.switch(MOVED, started.id)).error.code).toBe(
                "TenantManager/StorageCopy/Running"
            );

            const { status, runs } = await tasks.run(handler, tasks.takeLast());

            expect(status).toBe("done");
            expect(runs).toBeGreaterThan(20);
            expect(await driver.getCopy(MOVED)).toMatchObject({
                id: started.id,
                status: "copied",
                error: null,
                report: { missingModels: ["gone"], unrecognised: { count: 0, examples: [] } }
            });
            expect(await driver.run("countTasks", { tenant: "root" })).toBe(0);
            // Nothing switches by itself.
            expect(await where()).toBe(source);
            expect(await driver.getEntryStorage(MOVED)).toBe(source);

            const switched = await driver.switch(MOVED, started.id);

            expect(switched.error).toBeNull();
            expect(switched.data.status).toBe("switched");
            const { data: listedCopies } = await driver.listCopies(PAGE_OF_TENANTS);
            expect(listedCopies).toEqual([switched.data]);
            expect(await where()).toBe(target);
            expect(await driver.getEntryStorage(MOVED)).toBe(target);
            expect(await read(target)).toEqual(before);

            await driver.run("createEntry", { tenant: MOVED, id: "after-the-move" });
            await driver.run("publish", { tenant: MOVED, id: "after-the-move#0001" });
            const listed = await driver.run("list", { tenant: MOVED });
            expect(listed.published).toContain("after-the-move#0001");
            expect(listed.latest).toContain("revisions#0003");
            // The old data is kept as it was.
            expect(await read(source)).toEqual(before);

            const again = await driver.switch(MOVED, started.id);
            expect(again.error.code).toBe("TenantManager/StorageCopy/NotUsable");
        });

        it("can still be renamed after the move, but not put on another storage", async () => {
            const { source, target } = backend;
            const id = await copyToEnd();
            await driver.switch(MOVED, id);

            const renamed = await driver.updateTenant(MOVED, { name: "Renamed" });
            expect(renamed.error).toBeNull();
            expect(await where()).toBe(target);

            const input = { extensions: { storage: source } };
            const moved = await driver.updateTenant(MOVED, input);
            expect(moved.error.message).toContain("its storage can't be changed by editing it");
            expect(await driver.getEntryStorage(MOVED)).toBe(target);
        });

        it("starts a new copy once a crashed one was silent for 20 minutes, and stops the old one", async () => {
            const { source, target, handler, tasks } = backend;
            const { data: crashed } = await startCopy();
            const oldTask = tasks.takeLast();
            await tasks.run(handler, oldTask, async () => {
                const rows = await backend.knex("webiny_core_roles").where({ tenant: MOVED });
                return rows.length > 0;
            });
            const silent = { tenant: "root", copyId: crashed.id };

            await driver.run("makeCopySilent", { ...silent, minutes: 19 });
            expect((await driver.getCopy(MOVED)).status).toBe("copying");
            expect((await startCopy()).error.code).toBe("TenantManager/StorageCopy/Running");

            await driver.run("makeCopySilent", { ...silent, minutes: 21 });
            expect(await driver.getCopy(MOVED)).toMatchObject({
                status: "failed",
                error: { code: "TenantManager/StorageCopy/Stopped" }
            });
            await driver.run("edit", { tenant: MOVED });
            await driver.run("editData", { tenant: MOVED });
            const { data: started } = await startCopy();
            const newTask = tasks.takeLast();
            await tasks.runOnce(handler, newTask);

            // The old one wakes up after all.
            expect(await tasks.runOnce(handler, oldTask)).toBe("done");
            expect((await driver.getCopy(MOVED)).id).toBe(started.id);

            expect((await tasks.run(handler, newTask)).status).toBe("done");
            const { error } = await driver.switch(MOVED, crashed.id);
            expect(error.code).toBe("TenantManager/StorageCopy/NotUsable");
            expect(await read(target)).toEqual(await read(source));
            expect((await driver.switch(MOVED, started.id)).error).toBeNull();
        });

        it("doesn't switch to a copy that differs, and copies again after it", async () => {
            const { source, target, handler, tasks } = backend;
            const { data: started } = await startCopy();
            const task = tasks.takeLast();
            await tasks.run(handler, task, async () => (await getStage(started.id)) === "verify");
            await backend
                .knex("webiny_core_api_keys")
                .where({ tenant: MOVED, id: "shop" })
                .delete();

            expect((await tasks.run(handler, task)).status).toBe("error");

            const failed = await driver.getCopy(MOVED);
            expect(failed).toMatchObject({
                status: "failed",
                error: { code: "Tenancy/TenantCopy/Differs" }
            });
            expect(failed.error.message).toContain(
                `one of the API keys is missing in the copy: "shop"`
            );
            const refused = await driver.switch(MOVED, started.id);
            expect(refused.error.code).toBe("TenantManager/StorageCopy/NotUsable");
            expect(await where()).toBe(source);

            const id = await copyToEnd();
            expect((await driver.switch(MOVED, id)).error).toBeNull();
            expect(await read(target)).toEqual(await read(source));
        });

        it("forgets the copies of a deleted tenant, and stops one that is running", async () => {
            const { handler, tasks } = backend;
            const { data: started } = await startCopy();
            const task = tasks.takeLast();
            await tasks.runOnce(handler, task);

            expect((await driver.deleteTenant(MOVED)).error).toBeNull();

            expect(await tasks.runOnce(handler, task)).toBe("done");
            expect(await driver.getCopy(MOVED)).toBeUndefined();
            expect((await driver.listCopies(PAGE_OF_TENANTS)).data).toEqual([]);
            await driver.createTenant(MOVED, backend.source);
            const { error } = await driver.switch(MOVED, started.id);
            expect(error.code).toBe("TenantManager/StorageCopy/NotUsable");
        });
    });
};
