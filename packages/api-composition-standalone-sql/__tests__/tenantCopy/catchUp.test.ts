import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { KnexClient } from "@webiny/api-core-sql";
import type { CopyBackend } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/CopyBackend.js";
import { CopyDriver } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/CopyDriver.js";
import type { CopyProbeAction } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/copyProbe.js";
import { describeCatchUpContract } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/describeCatchUpContract.js";
import { startCopyBackend } from "./startCopyBackend.js";

describeCatchUpContract("Postgres to Postgres", () => startCopyBackend("pglite"));

const MOVED = "moved";

/* DynamoDB can't have two entries of a tenant with the same id. */
describe("catching up with entries of two models that have the same id", () => {
    let backend: CopyBackend;
    let driver: CopyDriver;

    const onSource = (action: string, args: object = {}) => {
        return driver.run(action, { tenant: MOVED, storage: backend.source, ...args });
    };

    beforeEach(async () => {
        backend = await startCopyBackend("pglite");
        driver = new CopyDriver(backend, MOVED);
        await driver.run("createTenant", { tenant: MOVED, storage: backend.source });
        await onSource("write");
    });

    afterEach(async () => {
        await backend.close();
    });

    it("deletes a revision that another model has with the same id", async () => {
        for (const name of ["Yak", "Zebra"]) {
            const model = await onSource("createModel", { name });
            await onSource("createEntryOf", { model, id: "home" });
            await onSource("addRevisionOf", { model, id: "home#0001" });
        }
        await driver.copy();
        await driver.run("setTenant", { tenant: MOVED, settings: { storage: backend.target } });
        // Both entries change, so they come in one batch.
        await onSource("deleteRevisionOf", { model: "zebra", id: "home#0002" });
        await onSource("addRevisionOf", { model: "yak", id: "home#0002" });

        const { report } = await driver.catchUp();

        expect(report!.conflicts.count).toBe(0);
        const rows = await backend
            .knex("webiny_cms_entries")
            .where({ tenant: MOVED, entry_id: "home" })
            .orderBy(["model_id", "version"]);
        const revisions = rows.map(row => `${row.model_id}/${row.id} ${row.is_latest}`);
        expect(revisions).toEqual([
            "yak/home#0001 false",
            "yak/home#0002 false",
            "yak/home#0003 true",
            "zebra/home#0001 true"
        ]);
    });
});

/*
 * The API refuses to put two folders into each other, but a copy or a round can read them so: the first
 * one before they swap places, and the second one after. Here, the old storage really has them like that
 * for a while.
 */
const setParent: CopyProbeAction = async (scope, { id, parentId }) => {
    const { client: knex } = scope.resolve(KnexClient);
    await knex("webiny_cms_entries")
        .where({ tenant: MOVED, model_id: "wbyAcoFolder", entry_id: id })
        .update({
            data: knex.raw("jsonb_set(data, '{values,text@parentId}', ?::jsonb)", [
                JSON.stringify(parentId)
            ])
        });
};

describe("catching up with folders that were read while they swapped places", () => {
    let backend: CopyBackend;
    let driver: CopyDriver;
    let ids: Record<"one" | "two" | "inner", string>;

    const onSource = (action: string, args: object = {}) => {
        return driver.run(action, { tenant: MOVED, storage: backend.source, ...args });
    };
    const switchToTarget = () => {
        const settings = { storage: backend.target };
        return driver.run("setTenant", { tenant: MOVED, settings });
    };
    /* "one" has the folders "two" and "inner" in it, and an entry in the last one. */
    const createFolders = async () => {
        const permissions = [{ target: "admin:owner", level: "owner" }];
        const one = await onSource("createFolder", { slug: "one", permissions });
        const two = await onSource("createFolder", { slug: "two", parentId: one });
        const inner = await onSource("createFolder", { slug: "inner", parentId: two });
        await onSource("createEntry", { id: "filed", location: { folderId: inner } });
        ids = { one, two, inner };
    };
    const startLoop = () => onSource("setParent", { id: ids.one, parentId: ids.two });
    const endLoop = () => onSource("setParent", { id: ids.one, parentId: null });
    const readPaths = async () => {
        const rows = await backend
            .knex("webiny_aco_folders")
            .where({ tenant: MOVED })
            .whereIn("id", Object.values(ids))
            .orderBy("slug_path");
        return rows.map(row => row.slug_path);
    };
    const readStoredIds = async () => {
        const rows = await backend
            .knex("webiny_cms_entries")
            .where({ tenant: MOVED })
            .whereIn("entry_id", [...Object.values(ids), "filed"]);
        return rows.map(row => row.entry_id).sort();
    };
    const ALL_PATHS = ["root/one", "root/one/two", "root/one/two/inner"];

    beforeEach(async () => {
        backend = await startCopyBackend("pglite", { setParent });
        driver = new CopyDriver(backend, MOVED);
        await driver.run("createTenant", { tenant: MOVED, storage: backend.source });
        await onSource("write");
    });

    afterEach(async () => {
        await backend.close();
    });

    it("brings new ones and what is in them later in the same round", async () => {
        await driver.copy();
        await switchToTarget();
        await createFolders();
        await startLoop();

        let isLoop = true;
        const { report } = await driver.catchUpInManyCalls({ batchSize: 2 }, async ({ phase }) => {
            if (isLoop && phase !== "changes") {
                expect(await readStoredIds()).toEqual([]);
                await endLoop();
                isLoop = false;
            }
        });

        expect(report.conflicts).toEqual({ count: 0, first: [] });
        expect(await readStoredIds()).toEqual([...Object.values(ids), "filed"].sort());
        expect(await readPaths()).toEqual(ALL_PATHS);
    });

    it("brings new ones with the next round when they stay like that", async () => {
        await driver.copy();
        await switchToTarget();
        await createFolders();
        await startLoop();

        const { report } = await driver.catchUp();

        const reasons = report!.conflicts.first.map(({ key, reason }) => [key, reason]);
        expect(Object.fromEntries(reasons)).toEqual({
            [`wbyAcoFolder/${ids.one}`]: "insideItself",
            [`wbyAcoFolder/${ids.two}`]: "insideItself",
            [`wbyAcoFolder/${ids.inner}`]: "needsRefused",
            "article/filed": "needsRefused"
        });
        expect(await readStoredIds()).toEqual([]);

        await endLoop();
        const next = await driver.catchUp();
        expect(next.report!.conflicts.count).toBe(0);
        expect(await readPaths()).toEqual(ALL_PATHS);
    });

    it("gives all of them their place again after a copy had read them like that", async () => {
        await createFolders();
        await startLoop();
        await driver.copy();
        await switchToTarget();
        // They're stored, but have no place among the other folders.
        expect(await readStoredIds()).toHaveLength(4);
        expect(await readPaths()).toEqual([]);

        // Only one of them has changed.
        await endLoop();
        const { report } = await driver.catchUp();

        expect(report!.conflicts.count).toBe(0);
        expect(await readPaths()).toEqual(ALL_PATHS);
    });
});
