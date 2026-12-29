import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CatchUpConflictData } from "@webiny/api-core/domain/tenancy/CatchUpConflict.js";
import type { CopyBackend } from "./CopyBackend.js";
import { CopyDriver } from "./CopyDriver.js";
import { role } from "./tenantData.js";

const MOVED = "moved";
const NEIGHBOUR = "neighbour";
const FOLDER = "wbyAcoFolder";
const NOTES = "webiny_tenant_copied_records";
const ARTICLES = ["binned", "expiring", "in-oldest", "plain", "revisions", "unpublished"];
const NEW_ARTICLES = ["added", "filed", "summed-up"];

type Folders = Record<
    "parent" | "child" | "grandchild" | "old" | "older" | "oldest" | "empty",
    string
>;

/* Bringing the new storage up to date after the switch, for every storage a tenant can move away from. */
export const describeCatchUpContract = (name: string, start: () => Promise<CopyBackend>): void => {
    describe(`catching up after a tenant was switched: ${name}`, () => {
        let backend: CopyBackend;
        let driver: CopyDriver;
        let folders: Folders;

        const onSource = (action: string, args: object = {}) => {
            return driver.run(action, { tenant: MOVED, storage: backend.source, ...args });
        };
        const onTarget = (action: string, args: object = {}) => {
            return driver.run(action, { tenant: MOVED, storage: backend.target, ...args });
        };
        const switchToTarget = () => {
            const settings = { storage: backend.target };
            return driver.run("setTenant", { tenant: MOVED, settings });
        };
        /* What a server started by itself, such as the task that follows a change of a model. */
        const listStartedTasks = async (): Promise<string[]> => {
            const ids: string[] = await onSource("listEntriesOf", { model: "wbyTask" });
            return ids.filter(id => id !== "task#0001");
        };
        const copyAndSwitch = async () => {
            await driver.copy();
            await switchToTarget();
        };

        const read = async (storage: string, folderIds: string[]) => {
            const args = { tenant: MOVED, storage };
            const articles = [...ARTICLES, ...NEW_ARTICLES];
            return {
                cms: await driver.run("read", { ...args, articles, folders: folderIds }),
                data: await driver.run("readData", args)
            };
        };
        const readPaths = async (): Promise<Record<string, string>> => {
            const where = { tenant: MOVED, model_id: FOLDER, is_latest: true };
            const rows = await backend.knex("webiny_cms_entries").where(where);
            return Object.fromEntries(
                rows.map(row => [row.entry_id, row.data.values["text@path"]])
            );
        };
        /*
         * On DynamoDB, a background task updates the paths of what is in a folder that moved. No tasks run
         * here, so the old storage can have outdated ones.
         */
        const readWithoutPaths = async (storage: string, folderIds: string[]) => {
            const found = await read(storage, folderIds);
            for (const revisions of Object.values<any[]>(found.cms.folders.revisions)) {
                revisions.forEach(({ values }) => delete values.path);
            }
            return found;
        };
        const expectSame = async (folderIds: string[] = []) => {
            const ids = [...Object.values(folders), ...folderIds];
            const { source, target, knex } = backend;
            expect(await readWithoutPaths(target, ids)).toEqual(
                await readWithoutPaths(source, ids)
            );
            const catalog = await knex("webiny_aco_folders").where({ tenant: MOVED });
            const paths = catalog.map(({ id, slug_path }) => [id, slug_path]);
            expect(await readPaths()).toEqual(Object.fromEntries(paths));
            // Nothing else either, and every record as its fingerprint says.
            await onTarget("count");
        };
        /* A record that both storages have the same of, or that only one has changed, isn't in it. */
        const listConflicts = (first: CatchUpConflictData[]) => {
            return Object.fromEntries(
                first.map(({ key, reason, field }) => [key, field ? `${reason} ${field}` : reason])
            );
        };

        /*
         * What is in a folder that the catalog doesn't have is open to everyone. So is a folder whose
         * parent it doesn't know.
         */
        const expectNothingWithoutItsFolder = async () => {
            const { knex } = backend;
            const rows = await knex("webiny_cms_entries").where({ tenant: MOVED, is_latest: true });
            const catalog = await knex("webiny_aco_folders").where({ tenant: MOVED });
            const paths = new Map(catalog.map(folder => [folder.id, folder.id_path]));
            for (const { model_id, entry_id, data } of rows) {
                const isFolder = model_id === FOLDER;
                const container = isFolder ? data.values["text@parentId"] : data.location?.folderId;
                if (container && container !== "root") {
                    expect(paths.has(container), `${container} of ${entry_id}`).toBe(true);
                }
                if (isFolder) {
                    const parents = container && container !== "root" ? paths.get(container) : [];
                    expect(paths.get(entry_id)).toEqual([...(parents ?? []), entry_id]);
                }
            }
        };

        beforeEach(async () => {
            backend = await start();
            driver = new CopyDriver(backend, MOVED);
            await driver.run("createTenant", { tenant: MOVED, storage: backend.source });
            await onSource("writeData");
            folders = { ...(await onSource("write")), ...(await onSource("writeMoreContent")) };
        });

        afterEach(async () => {
            await backend.close();
        });

        it("carries over what was added, changed and deleted during the copy, one record per call", async () => {
            const { source, target, knex } = backend;
            await driver.run("createTenant", { tenant: NEIGHBOUR, storage: target });
            await driver.run("writeData", { tenant: NEIGHBOUR });
            await driver.run("write", { tenant: NEIGHBOUR });
            const readNeighbour = () => {
                const args = { tenant: NEIGHBOUR, storage: target };
                const content = { articles: ARTICLES.slice(0, 2), folders: [] };
                return Promise.all([
                    driver.run("read", { ...args, ...content }),
                    driver.run("readData", args)
                ]);
            };
            const neighbour = await readNeighbour();

            const { checkpoint } = await driver.copyUntil(({ checkpoint }) => {
                return checkpoint.stage === "verify";
            });
            const newFolders: string[] = await onSource("changeEverything", { folders });
            // They run, and are deleted then.
            await expect.poll(listStartedTasks, { timeout: 15_000 }).toEqual([]);
            const { report: copied } = await driver.copy({ from: checkpoint });
            // The copy itself is still what it was, except for who has access.
            expect(copied?.counts["cms/entries"]).toMatchObject({ obsolete: 1, article: 6 });
            const sourceData = await driver.run("readData", { tenant: MOVED, storage: source });
            const targetData = await onTarget("readData");
            for (const kind of ["roles", "teams", "apiKeys", "users"]) {
                expect(targetData[kind]).toEqual(sourceData[kind]);
            }
            expect(targetData.values.settings).not.toEqual(sourceData.values.settings);

            await switchToTarget();
            const { calls, report } = await driver.catchUpInManyCalls(
                { batchSize: 1 },
                expectNothingWithoutItsFolder
            );

            expect(calls).toBeGreaterThan(20);
            await expectSame(newFolders);
            expect(report.conflicts).toEqual({ count: 0, first: [] });
            expect(report.changes).toEqual({
                "core/keyValues": { added: 0, changed: 2, deleted: 1, conflicts: 0 },
                "auditLogs/logs": { added: 1, changed: 0, deleted: 0, conflicts: 0 },
                "cms/groups": { added: 1, changed: 0, deleted: 1, conflicts: 0 },
                "cms/models": { added: 1, changed: 1, deleted: 1, conflicts: 0 },
                // Three articles, a story and five folders. "plain", "revisions" and folders that moved.
                "cms/entries": {
                    added: 9,
                    changed: expect.any(Number),
                    deleted: 6,
                    conflicts: 0
                }
            });
            expect(await readNeighbour()).toEqual(neighbour);

            // The search follows, and the rows that were there already fit the changed model.
            const list = await onTarget("list");
            expect(list.latest).toEqual([
                "added#0001",
                "expiring#0001",
                "filed#0001",
                "plain#0001",
                "revisions#0002",
                "summed-up#0001"
            ]);
            expect(list.found).toEqual([]);
            const owner = ["admin:owner owner"];
            expect(list.folders).toMatchObject({ "root/one/two/three/four/five": owner });
            const scopes = await knex("webiny_cms_scopes").where({ tenant: MOVED });
            const [article] = scopes.filter(scope => scope.model_id === "article");
            expect(article.slot_map.state ?? {}).toEqual({});
            expect(article.slot_map.retired ?? []).toEqual([]);
            const [obsolete] = scopes.filter(scope => scope.model_id === "obsolete");
            expect(obsolete.slot_map).toEqual({});

            const again = await driver.catchUp();
            expect(again.report?.changes).toEqual({});
            await expectSame(newFolders);
        });

        it("can repeat any batch that was written but not saved", async () => {
            await copyAndSwitch();
            const newFolders: string[] = await onSource("changeEverything", { folders });
            // The tenant is no longer on the storage that has them, so they stay there.
            const tasks = await listStartedTasks();

            const once = await driver.catchUpInManyCalls({ batchSize: 1 }, async from => {
                // Its result is lost: the next call starts from the same place.
                await driver.catchUp({ batchSize: 1, batches: 1, from });
            });

            await expectSame(newFolders);
            const { changes, conflicts } = once.report;
            expect(conflicts.count).toBe(0);
            const added = 9 + tasks.length;
            expect(changes["cms/entries"]).toMatchObject({ added, deleted: 6 });
            expect(changes["core/roles"]).toEqual({
                added: 1,
                changed: 1,
                deleted: 1,
                conflicts: 0
            });
        });

        it("keeps the new storage's version of what was changed on both", async () => {
            await copyAndSwitch();
            await onSource("changeSome", { text: "from the old one" });
            await onTarget("changeSome", { text: "from the new one" });
            // Only changed there.
            await onSource("storeKeyValue", { key: "chat-2", value: "from the old one" });
            await onTarget("storeKeyValue", { key: "chat-1", value: "from the new one" });
            // The same on both.
            await onSource("storeKeyValue", { key: "flag", value: true });
            await onTarget("storeKeyValue", { key: "flag", value: true });
            await onSource("deleteEntry", { model: "article", id: "unpublished" });
            await onTarget("deleteEntry", { model: "article", id: "unpublished" });
            // Deleted on one, changed on the other.
            await onSource("deleteEntry", { model: "article", id: "revisions" });
            const kept = { id: "revisions", version: 3, values: { title: "kept" } };
            await onTarget("updateArticle", kept);
            await onSource("updateArticle", { id: "expiring", values: { title: "lost" } });
            await onTarget("deleteEntry", { model: "article", id: "expiring" });
            // The same slug.
            await onSource("storeRecord", { type: "role", record: role("theirs", "reporter") });
            await onTarget("storeRecord", { type: "role", record: role("ours", "reporter") });

            const { report } = await driver.catchUp();

            expect(listConflicts(report!.conflicts.first)).toEqual({
                "article/plain": "changedInBoth",
                editor: "changedInBoth",
                settings: "changedInBoth",
                "article/revisions": "deletedInSource",
                "article/expiring": "deletedInTarget",
                theirs: "taken slug"
            });
            expect(report!.changes["core/keyValues"]).toEqual({
                added: 0,
                changed: 1,
                deleted: 0,
                conflicts: 1
            });
            const { values, roles } = await onTarget("readData");
            expect(values.settings.value).toBe("from the new one");
            expect(values["chat-1"].value).toBe("from the new one");
            expect(values["chat-2"].value).toBe("from the old one");
            const names = roles.map((item: { id: string; name: string }) => [item.id, item.name]);
            expect(Object.fromEntries(names)).toMatchObject({
                editor: "from the new one",
                ours: "Role ours"
            });
            expect(names.flat()).not.toContain("theirs");
            const list = await onTarget("list");
            expect(list.latest).toEqual(["in-oldest#0001", "plain#0001", "revisions#0003"]);

            // Nothing new, and the list stays.
            const again = await driver.catchUp();
            expect(again.report!.changes).toEqual({});
            expect(again.report!.conflicts).toEqual(report!.conflicts);
            const messages = again.report!.conflicts.first.map(({ message }) => message);
            expect(messages).toContain(
                `one of the content entries was changed on both storages: "article/plain"`
            );
        });

        it("keeps what is still used on the new storage, and brings nothing without its folder", async () => {
            await copyAndSwitch();
            // A model, its group and a folder are gone there, and got something new here.
            await onTarget("createObsoleteEntry", { id: "new-entry" });
            await onSource("deleteEntry", { model: "obsolete", id: "obsolete-entry" });
            await onSource("deleteModelAndGroup");
            const inOldest = { location: { folderId: folders.oldest } };
            await onTarget("createEntry", { id: "new-in-oldest", ...inOldest });
            await onSource("deleteEntry", { model: "article", id: "in-oldest" });
            for (const id of [folders.oldest, folders.older, folders.old]) {
                await onSource("deleteFolder", { id });
            }
            // A folder is gone here, and got something new there.
            await onTarget("deleteFolder", { id: folders.empty });
            await onSource("createEntry", { id: "lost", location: { folderId: folders.empty } });
            // A folder that neither has: it was never there.
            await onSource("createEntry", { id: "dangling", location: { folderId: "nowhere" } });

            const { report } = await driver.catchUp();

            const { knex } = backend;
            const [group] = await knex("webiny_cms_groups").where({
                tenant: MOVED,
                slug: "obsolete"
            });
            expect(listConflicts(report!.conflicts.first)).toEqual({
                obsolete: "inUse",
                [group.id]: "inUse",
                [`${FOLDER}/${folders.oldest}`]: "inUse",
                [`${FOLDER}/${folders.older}`]: "inUse",
                [`${FOLDER}/${folders.old}`]: "inUse",
                "article/lost": "needsDeleted"
            });
            const list = await onTarget("list");
            expect(list.latest).toContain("new-in-oldest#0001");
            expect(list.latest).toContain("dangling#0001");
            expect(list.latest).not.toContain("in-oldest#0001");
            expect(list.latest).not.toContain("lost#0001");
            expect(list.folders["root/old/older/oldest"]).toEqual(["admin:owner owner"]);
        });

        it("replaces a group that was deleted and created again with the same slug", async () => {
            await copyAndSwitch();
            const id = await onSource("replaceBlogGroup");

            const { report } = await driver.catchUp();

            expect(report!.conflicts.first).toEqual([]);
            const groups = await backend
                .knex("webiny_cms_groups")
                .where({ tenant: MOVED, slug: "blog" });
            expect(groups.map(group => group.id)).toEqual([id]);
        });

        it("never has two groups or models with the same name while it replaces one", async () => {
            const { knex } = backend;
            await onSource("createModel", { name: "Zebra" });
            await onSource("createEntryOf", { model: "zebra", id: "old" });
            await copyAndSwitch();
            const groupId = await onSource("replaceBlogGroup");
            await onSource("deleteEntry", { model: "zebra", id: "old" });
            await onSource("deleteModel", { model: "zebra" });
            // It's read before the one it replaces.
            await onSource("createModel", { name: "Zebra", modelId: "horse" });
            await onSource("createEntryOf", { model: "horse", id: "new" });
            const listGroups = () => {
                return knex("webiny_cms_groups").where({ tenant: MOVED, slug: "blog" }).pluck("id");
            };
            const listModels = () => {
                const where = { tenant: MOVED, singularApiName: "Zebra" };
                return knex("webiny_cms_models").where(where).pluck("modelId");
            };

            const { report } = await driver.catchUpInManyCalls({ batchSize: 1 }, async () => {
                expect(await listGroups()).toHaveLength(1);
                expect(await listModels()).toHaveLength(1);
            });

            expect(report.conflicts.first).toEqual([]);
            expect(await listGroups()).toEqual([groupId]);
            expect(await listModels()).toEqual(["horse"]);
            expect(await onTarget("listEntriesOf", { model: "horse" })).toEqual(["new#0001"]);
        });

        it("keeps the new storage's group and model when both storages added one with the same name", async () => {
            const { knex } = backend;
            await copyAndSwitch();
            const marketing = { name: "Marketing", slug: "marketing" };
            const theirs = await onSource("createGroup", marketing);
            const ours = await onTarget("createGroup", marketing);
            await onSource("createModel", { name: "Zebra", modelId: "theirs" });
            await onSource("createEntryOf", { model: "theirs", id: "stripes" });
            await onTarget("createModel", { name: "Zebra", modelId: "ours" });

            const { report } = await driver.catchUp();

            expect(listConflicts(report!.conflicts.first)).toEqual({
                [theirs]: "taken slug",
                theirs: "taken singularApiName",
                "theirs/stripes": "needsRefused"
            });
            const groups = await knex("webiny_cms_groups")
                .where({ tenant: MOVED, slug: "marketing" })
                .pluck("id");
            expect(groups).toEqual([ours]);
            const models = await knex("webiny_cms_models")
                .where({ tenant: MOVED, singularApiName: "Zebra" })
                .pluck("modelId");
            expect(models).toEqual(["ours"]);
            const entries = knex("webiny_cms_entries").where({ tenant: MOVED });
            expect(await entries.where({ model_id: "theirs" })).toEqual([]);
        });

        it("brings no entry of a model that was deleted on the new storage", async () => {
            await onSource("createModel", { name: "Zebra" });
            await copyAndSwitch();
            await onSource("createEntryOf", { model: "zebra", id: "stripes" });
            await onTarget("deleteModel", { model: "zebra" });

            const { report } = await driver.catchUp();

            expect(listConflicts(report!.conflicts.first)).toEqual({
                "zebra/stripes": "needsDeleted"
            });
            const where = { tenant: MOVED, model_id: "zebra" };
            expect(await backend.knex("webiny_cms_entries").where(where)).toEqual([]);
        });

        it("copies no entry without its folder, also when the folder is new", async () => {
            const createEntries = async (first: number, input: object = {}) => {
                const ids = Array.from({ length: 8 }, (_, index) => `zz-${first + index}`);
                for (const id of ids) {
                    await onSource("createEntryOf", { model: "zebra", id, ...input });
                }
                return ids;
            };
            // On Postgres, they're read after all folders, so the copy stops where it has read those.
            // DynamoDB has an order of its own.
            await onSource("createModel", { name: "Zebra" });
            const before = await createEntries(10);
            const { stats } = await driver.copy();
            const upToFirst = stats.transferred["cms/entries"] - before.length + 1;
            const { checkpoint } = await driver.copyUntil(
                ({ stats }) => stats.transferred["cms/entries"] === upToFirst,
                { batchSize: 1 }
            );
            const permissions = [{ target: "admin:owner", level: "owner" }];
            const parentId = await onSource("createFolder", { slug: "secret", permissions });
            const folderId = await onSource("createFolder", { slug: "inner", parentId });
            const added = await createEntries(20, { location: { folderId } });

            await driver.copy({ from: checkpoint });

            await expectNothingWithoutItsFolder();
            await switchToTarget();
            const { report } = await driver.catchUp();
            expect(report!.conflicts.count).toBe(0);
            await expectNothingWithoutItsFolder();
            const list = await onTarget("list");
            expect(list.folders["root/secret/inner"]).toEqual(["admin:owner owner"]);
            const ids = [...before, ...added].map(id => `${id}#0001`);
            expect(await onTarget("listEntriesOf", { model: "zebra" })).toEqual(ids);
        });

        it("lists the entries that came before their model", async () => {
            const { checkpoint } = await driver.copyUntil(
                ({ stats }) => (stats.transferred["cms/entries"] ?? 0) > 0,
                { batchSize: 1 }
            );
            await onSource("createModel", { name: "Zebra" });
            await onSource("createEntryOf", { model: "zebra", id: "zz-1" });
            await driver.copy({ from: checkpoint });
            await switchToTarget();

            // And one that is created after a round has read the models.
            let from: unknown;
            await driver.catchUpInManyCalls({}, async ({ phase, place }) => {
                if (phase === "changes" && place?.kind === "cms/entries" && !from) {
                    from = { round: 1, phase, place };
                    await onSource("createModel", { name: "Yak" });
                    await onSource("createEntryOf", { model: "yak", id: "zz-2" });
                }
            });
            expect(from).toBeDefined();
            expect(await onTarget("listEntriesOf", { model: "zebra" })).toEqual(["zz-1#0001"]);

            await driver.catchUp();
            expect(await onTarget("listEntriesOf", { model: "yak" })).toEqual(["zz-2#0001"]);
            expect(await onTarget("listEntriesOf", { model: "zebra" })).toEqual(["zz-1#0001"]);
        });

        it("finds the entries that came before a change to their model", async () => {
            const findBy = (summary: string) => {
                return onTarget("listEntriesOf", {
                    model: "zebra",
                    where: { values: { summary } }
                });
            };
            const createWithSummary = (id: string, summary: string) => {
                return onSource("createEntryOf", {
                    model: "zebra",
                    id,
                    values: { title: id, summary }
                });
            };
            await onSource("createModel", { name: "Zebra" });
            await onSource("createEntryOf", { model: "zebra", id: "zz-0" });
            const { checkpoint } = await driver.copyUntil(
                ({ stats }) => (stats.transferred["cms/entries"] ?? 0) > 0,
                { batchSize: 1 }
            );
            await onSource("addSummary", { model: "zebra" });
            await createWithSummary("zz-1", "striped");
            await driver.copy({ from: checkpoint });
            await switchToTarget();

            await driver.catchUp();

            expect(await findBy("striped")).toEqual(["zz-1#0001"]);
            const all = ["zz-0#0001", "zz-1#0001"];
            expect(await onTarget("listEntriesOf", { model: "zebra" })).toEqual(all);
        });

        it("only writes the folders and permissions that have changed", async () => {
            await copyAndSwitch();
            /* Postgres gives a row a new version with every write. */
            const readVersions = async (table: string, id: string) => {
                const { rows } = await backend.knex.raw(
                    `SELECT ?? AS id, xmin::text AS version FROM ?? WHERE tenant = ?`,
                    [id, table, MOVED]
                );
                return new Map<string, string>(
                    rows.map((row: { id: string; version: string }) => [row.id, row.version])
                );
            };
            const read = () => {
                return Promise.all([
                    readVersions("webiny_aco_folders", "id"),
                    readVersions("webiny_aco_folder_grants", "folder_id")
                ]);
            };
            const listChanged = (before: Map<string, string>, after: Map<string, string>) => {
                expect(after.size).toBe(before.size);
                return [...after.keys()].filter(id => after.get(id) !== before.get(id));
            };
            const [folderRows, grantRows] = await read();
            const permissions = [{ target: "admin:editor", level: "viewer" }];
            await onSource("setFolderPermissions", { id: folders.child, permissions });
            await onSource("updateFolder", { id: folders.empty, data: { slug: "renamed" } });

            await driver.catchUp();

            const [newFolderRows, newGrantRows] = await read();
            expect(listChanged(folderRows, newFolderRows)).toEqual([folders.empty]);
            expect(listChanged(grantRows, newGrantRows)).toEqual([folders.child]);
            const list = await onTarget("list");
            expect(list.folders).toMatchObject({
                "root/parent/child": ["admin:editor viewer", "admin:owner owner"],
                "root/renamed": ["admin:owner owner"]
            });
        });

        it("corrects the paths of what is in a folder that was renamed", async () => {
            await copyAndSwitch();
            await onSource("updateFolder", { id: folders.parent, data: { slug: "renamed" } });
            // Only here, or edited here: the round doesn't store any of these.
            const added = await onTarget("createFolder", { slug: "new", parentId: folders.child });
            const inAdded = await onTarget("createFolder", { slug: "newer", parentId: added });
            await onTarget("updateFolder", { id: folders.grandchild, data: { title: "ours" } });

            await driver.catchUpInManyCalls({ batchSize: 1 });

            const child = "root/renamed/child";
            const paths = {
                [folders.parent]: "root/renamed",
                [folders.child]: child,
                [folders.grandchild]: `${child}/grandchild`,
                [added]: `${child}/new`,
                [inAdded]: `${child}/new/newer`,
                [folders.oldest]: "root/old/older/oldest"
            };
            expect(await readPaths()).toMatchObject(paths);
            const where = { values: { path: `${child}/new` } };
            const found = await onTarget("listEntriesOf", { model: FOLDER, where });
            expect(found).toEqual([`${added}#0001`]);

            // The corrected ones don't look edited here: the next change there still arrives.
            const permissions = [{ target: "admin:editor", level: "viewer" }];
            await onSource("setFolderPermissions", { id: folders.child, permissions });
            const { report } = await driver.catchUp();
            const conflicts = Object.keys(listConflicts(report!.conflicts.first));
            expect(conflicts).not.toContain(`${FOLDER}/${folders.child}`);
            expect(await readPaths()).toMatchObject(paths);
            const list = await onTarget("list");
            expect(list.folders[child]).toEqual(["admin:editor viewer", "admin:owner owner"]);
        });

        it("moves folders that swapped places, also when they're read one at a time", async () => {
            // Four, because a round only tries again twice.
            await onSource("moveFolder", { id: folders.empty, parentId: folders.oldest });
            await copyAndSwitch();
            // "empty" was in "oldest", that in "older", and that in "old".
            await onSource("moveFolder", { id: folders.empty, parentId: null });
            await onSource("moveFolder", { id: folders.oldest, parentId: folders.empty });
            await onSource("moveFolder", { id: folders.older, parentId: folders.oldest });
            await onSource("moveFolder", { id: folders.old, parentId: folders.older });

            const { report } = await driver.catchUpInManyCalls(
                { batchSize: 1 },
                expectNothingWithoutItsFolder
            );

            expect(report.conflicts).toEqual({ count: 0, first: [] });
            await expectSame();
            const list = await onTarget("list");
            expect(list.folders["root/empty/oldest/older/old"]).toEqual(["admin:owner owner"]);
        });

        it("keeps a folder where it is when both storages moved one of two into the other", async () => {
            await copyAndSwitch();
            await onSource("moveFolder", { id: folders.empty, parentId: folders.old });
            await onTarget("moveFolder", { id: folders.old, parentId: folders.empty });

            const { report } = await driver.catchUp();

            const conflicts = { [`${FOLDER}/${folders.empty}`]: "insideItself" };
            expect(listConflicts(report!.conflicts.first)).toEqual(conflicts);
            await expectNothingWithoutItsFolder();
            const owner = ["admin:owner owner"];
            expect((await onTarget("list")).folders).toMatchObject({
                "root/empty": owner,
                "root/empty/old": owner,
                "root/empty/old/older/oldest": owner
            });
            const again = await driver.catchUp();
            expect(again.report!.conflicts).toEqual(report!.conflicts);

            // Out of the way there: nothing is left to decide.
            await onSource("moveFolder", { id: folders.empty, parentId: null });
            const last = await driver.catchUp();
            expect(last.report!.conflicts.count).toBe(0);
            await expectNothingWithoutItsFolder();
        });

        it("notices a folder that was moved right before a round writes", async () => {
            await copyAndSwitch();
            let { checkpoint: from } = await driver.catchUp({ batches: 1 });
            while (from!.place?.kind !== "cms/entries") {
                from = (await driver.catchUp({ batches: 1, from })).checkpoint;
            }
            expect(from!.phase).toBe("changes");
            await onSource("moveFolder", { id: folders.empty, parentId: folders.old });

            const edit = { action: "moveFolder", id: folders.old, parentId: folders.empty };
            const { report } = await driver.catchUp({ from, edit, editBefore: 1 });

            expect(listConflicts(report!.conflicts.first)).toEqual({
                [`${FOLDER}/${folders.empty}`]: "insideItself"
            });
            await expectNothingWithoutItsFolder();
        });

        it("doesn't overwrite an edit made right before a round writes", async () => {
            await copyAndSwitch();
            await onSource("updateArticle", { id: "plain", values: { title: "theirs" } });
            let from: unknown;
            await driver.catchUpInManyCalls({}, async checkpoint => {
                if (checkpoint.phase === "changes" && checkpoint.place?.kind === "cms/entries") {
                    from ??= checkpoint;
                }
            });
            expect(from).toBeDefined();
            await onSource("updateArticle", { id: "plain", values: { title: "theirs again" } });

            const edit = { action: "updateArticle", id: "plain", values: { title: "ours" } };
            const { report } = await driver.catchUp({ from, edit, editBefore: 1 });

            expect(listConflicts(report!.conflicts.first)).toEqual({
                "article/plain": "changedInBoth"
            });
            const stored = await backend
                .knex("webiny_cms_entries")
                .where({ tenant: MOVED, id: "plain#0001" })
                .first();
            expect(stored.data.values["text@title"]).toBe("ours");
        });

        it("doesn't take an expired record for a deleted one", async () => {
            const expiresAt = Date.now() + 4000;
            await onSource("storeKeyValue", { key: "soon", value: 1, expiresAt });
            await onSource("storeAuditLog", { id: "soon", expiresAt });
            await onSource("createEntry", { id: "soon", expiresAt: Math.ceil(expiresAt / 1000) });
            await copyAndSwitch();
            await new Promise(resolve => setTimeout(resolve, expiresAt + 1100 - Date.now()));
            // DynamoDB deletes some of them, at a time of its own.
            await onSource("deleteKeyValue", { key: "soon" });
            await onSource("deleteEntry", { model: "article", id: "soon" });

            const { report } = await driver.catchUp();

            expect(report).toMatchObject({ changes: {}, conflicts: { count: 0 } });
            const { knex } = backend;
            expect(await knex("webiny_audit_logs").where({ id: "soon" })).toHaveLength(1);
            const entries = await knex("webiny_cms_entries").where({ entry_id: "soon" });
            expect(entries).toHaveLength(1);
        });

        it("only runs for the move that made the switch, and not after it was finished", async () => {
            const { knex } = backend;
            await driver.copy();
            await expect(driver.catchUp()).rejects.toThrow(`doesn't run on storage`);

            await switchToTarget();
            const notCurrent = "can no longer be changed by this copy";
            await expect(driver.catchUp({ copyId: "older" })).rejects.toThrow(notCurrent);
            await driver.catchUp({ batches: 2 });
            await expect(driver.copy()).rejects.toThrow("runs on storage");

            // Another one's end changes nothing.
            const finish = { tenant: MOVED, target: backend.target };
            await driver.run("finishCatchUp", { ...finish, copyId: "older" });
            expect((await knex(NOTES).where({ tenant: MOVED })).length).toBeGreaterThan(20);
            await driver.run("finishCatchUp", finish);
            expect(await knex(NOTES).where({ tenant: MOVED })).toEqual([]);
            await driver.run("finishCatchUp", finish);

            await onSource("changeSome", { text: "too late" });
            await expect(driver.catchUp()).rejects.toThrow(notCurrent);
            const { values } = await onTarget("readData");
            expect(values.settings.value).not.toBe("too late");
        });
    });
};
