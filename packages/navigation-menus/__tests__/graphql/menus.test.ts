import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { z } from "zod";
import { Result } from "@webiny/feature/api";
import { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuSyncStatePatch } from "~/api/domain/NavigationMenuSyncState.js";
import { CHANGE_MENU_SLUG } from "./menuQueries.js";
import { CREATE_MENU } from "./menuQueries.js";
import { DELETE_MENU } from "./menuQueries.js";
import { DELETE_MENU_REVISION } from "./menuQueries.js";
import { DESCRIBE_NODE_TYPE } from "./menuQueries.js";
import { GET_MENU } from "./menuQueries.js";
import { GET_MENU_SYSTEM_STAMP } from "./menuQueries.js";
import { LIST_MENUS } from "./menuQueries.js";
import { LIST_MENU_REVISIONS } from "./menuQueries.js";
import { LIST_NODE_FIELDS } from "./menuQueries.js";
import { LIST_NODE_TYPES } from "./menuQueries.js";
import { PUBLISH_MENU } from "./menuQueries.js";
import { PUBLISH_MENU_WITH_ORIGIN } from "./menuQueries.js";
import { UNPUBLISH_MENU } from "./menuQueries.js";
import { UPDATE_MENU } from "./menuQueries.js";

class DescribableNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type: string = "describable";
    public readonly label = "Describable";
    public readonly group: string | undefined = "Test group";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = z.object({}).strict();
    public titleRequired() {
        return false;
    }
    public allowsChildren() {
        return false;
    }
    public watchIds() {
        return [];
    }
    public async resolve(nodes: NavigationMenuNode[]) {
        return nodes.map(node => ({ nodeId: node.id, live: true }));
    }
    public async describe(input: Record<string, unknown>) {
        return { fields: [{ id: "path" }], echo: input };
    }
}

class ThrowingDescribeNodeTypeImpl
    extends DescribableNodeTypeImpl
    implements NavigationNodeType.Interface
{
    public override readonly type = "throwingDescribe";
    public override async describe(): Promise<never> {
        throw new Error("Describe backend is down.");
    }
}

interface SyncStateReads {
    /** Every `getMany` fails while set. */
    fail: boolean;
}

const syncStateReads: SyncStateReads = { fail: false };

class FailingSyncStateReads implements SyncStateRepository.Interface {
    constructor(private readonly decoratee: SyncStateRepository.Interface) {}

    async getMany(menuIds: string[]) {
        if (syncStateReads.fail) {
            return Result.fail(
                NavigationMenuPersistenceError.from(new Error("State read failed."))
            );
        }
        return this.decoratee.getMany(menuIds);
    }

    listByWatchIds(watchIds: string[]) {
        return this.decoratee.listByWatchIds(watchIds);
    }

    update(menuId: string, patch: NavigationMenuSyncStatePatch) {
        return this.decoratee.update(menuId, patch);
    }

    updateMany(menuIds: string[], patch: NavigationMenuSyncStatePatch) {
        return this.decoratee.updateMany(menuIds, patch);
    }

    deleteMany(menuIds: string[]) {
        return this.decoratee.deleteMany(menuIds);
    }
}

const FailingSyncStateReadsDecorator = SyncStateRepository.createDecorator({
    decorator: FailingSyncStateReads,
    dependencies: []
});

interface RevisionRow {
    id: string;
    version: number;
    savedOn: string;
    bySync: boolean;
}

interface WrittenMenu extends RevisionRow {
    menuId: string;
}

interface WrittenRevision {
    menu: WrittenMenu;
    token: Record<string, unknown>;
}

const ThrowingDescribeNodeType = NavigationNodeType.createImplementation({
    implementation: ThrowingDescribeNodeTypeImpl,
    dependencies: []
});

const DescribableNodeType = NavigationNodeType.createImplementation({
    implementation: DescribableNodeTypeImpl,
    dependencies: []
});

class UngroupedNodeTypeImpl
    extends DescribableNodeTypeImpl
    implements NavigationNodeType.Interface
{
    public override readonly type = "ungrouped";
    public override readonly group: string | undefined = undefined;
}

const UngroupedNodeType = NavigationNodeType.createImplementation({
    implementation: UngroupedNodeTypeImpl,
    dependencies: []
});

const tree = [
    {
        id: "node-aaaaaa",
        type: "group",
        title: "Products",
        data: {},
        extensions: {},
        children: [
            {
                id: "node-bbbbbb",
                type: "external",
                title: "Docs",
                data: { url: "https://webiny.com" },
                extensions: {},
                children: []
            }
        ]
    }
];

interface TitleRow {
    title: string;
}

interface TypeRow {
    type: string;
}

describe("Navigation menus GraphQL", () => {
    const handler = useGraphQLHandler({
        register: container => {
            container.register(DescribableNodeType);
            container.register(UngroupedNodeType);
            container.register(ThrowingDescribeNodeType);
        }
    });

    const run = async (query: string, variables?: Record<string, unknown>) => {
        const [response] = await handler.invoke({ body: { query, variables } });
        return response;
    };

    const createMenu = async (slug: string) => {
        const response = await run(CREATE_MENU, {
            input: { title: `Menu ${slug}`, slug, tree }
        });
        return response.data.navigationMenus.createMenu.data.menu;
    };

    const getDetails = async (menuId: string) => {
        const response = await run(GET_MENU, { menuId });
        return response.data.navigationMenus.getMenu;
    };

    it("runs the full flow: create, get, update, publish, list, unpublish, delete", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main header", slug: "main-header", tree }
        });
        const createResult = created.data.navigationMenus.createMenu;
        expect(createResult.error).toBeNull();
        expect(createResult.data.menu).toMatchObject({
            title: "Main header",
            version: 1,
            status: "draft",
            tree
        });
        expect(createResult.data.token).toMatchObject({
            latestRevisionId: createResult.data.menu.id,
            publishedRevisionId: null
        });
        const menuId = createResult.data.menu.menuId;

        const get = await getDetails(menuId);
        expect(get.error).toBeNull();
        expect(get.data.menu.menuId).toBe(menuId);
        expect(get.data.group.slug).toBe("main-header");
        expect(get.data.record.menuId).toBe(menuId);
        expect(get.data.token).toMatchObject({
            latestRevisionId: get.data.menu.id,
            publishedRevisionId: null,
            savedOn: expect.any(String)
        });

        const updated = await run(UPDATE_MENU, {
            input: { menuId, title: "Renamed", token: get.data.token }
        });
        expect(updated.data.navigationMenus.updateMenu.error).toBeNull();
        const updateData = updated.data.navigationMenus.updateMenu.data;
        expect(updateData.menu.title).toBe("Renamed");

        const published = await run(PUBLISH_MENU, {
            revisionId: updateData.menu.id,
            token: updateData.token
        });
        const publishData = published.data.navigationMenus.publishMenu.data;
        expect(published.data.navigationMenus.publishMenu.error).toBeNull();
        expect(publishData.menu.status).toBe("published");
        expect(publishData.token.publishedRevisionId).toBe(updateData.menu.id);

        const list = await run(LIST_MENUS);
        const listResult = list.data.navigationMenus.listMenus;
        expect(listResult.error).toBeNull();
        expect(listResult.data).toHaveLength(1);
        expect(listResult.data[0]).toMatchObject({
            menuId,
            status: "published",
            slug: "main-header",
            duplicating: false
        });
        expect(listResult.meta.totalCount).toBe(1);

        const revisions = await run(LIST_MENU_REVISIONS, { menuId });
        expect(revisions.data.navigationMenus.listMenuRevisions.data).toHaveLength(1);

        const unpublished = await run(UNPUBLISH_MENU, { menuId, token: publishData.token });
        const unpublishData = unpublished.data.navigationMenus.unpublishMenu.data;
        expect(unpublished.data.navigationMenus.unpublishMenu.error).toBeNull();
        expect(unpublishData.menu.status).toBe("unpublished");
        expect(unpublishData.token.publishedRevisionId).toBeNull();

        const deleted = await run(DELETE_MENU, { menuId });
        expect(deleted.data.navigationMenus.deleteMenu).toEqual({ data: true, error: null });

        const after = await run(LIST_MENUS);
        expect(after.data.navigationMenus.listMenus.data).toHaveLength(0);
    });

    it("accepts explicit nulls in listMenus", async () => {
        await createMenu("null-list");
        const response = await run(LIST_MENUS, {
            search: null,
            language: null,
            limit: null,
            after: null
        });
        const result = response.data.navigationMenus.listMenus;
        expect(result.error).toBeNull();
        expect(result.data).toHaveLength(1);
    });

    it("filters listMenus by search", async () => {
        await run(CREATE_MENU, { input: { title: "Footer links", slug: "footer-links" } });
        await run(CREATE_MENU, { input: { title: "Header links", slug: "header-links" } });

        const response = await run(LIST_MENUS, { search: "Foot" });
        const result = response.data.navigationMenus.listMenus;
        expect(result.error).toBeNull();
        expect(result.data.map((item: TitleRow) => item.title)).toEqual(["Footer links"]);
    });

    it("limits listMenus and reports more items", async () => {
        await createMenu("limit-one");
        await createMenu("limit-two");

        const response = await run(LIST_MENUS, { limit: 1 });
        const result = response.data.navigationMenus.listMenus;
        expect(result.error).toBeNull();
        expect(result.data).toHaveLength(1);
        expect(result.meta.hasMoreItems).toBe(true);
    });

    it("gets the latest revision for a null revision and the published one by name", async () => {
        const menu = await createMenu("revision-menu");
        const details = await getDetails(menu.menuId);

        const latest = await run(GET_MENU, { menuId: menu.menuId, revision: null });
        expect(latest.data.navigationMenus.getMenu.error).toBeNull();
        expect(latest.data.navigationMenus.getMenu.data.menu.id).toBe(menu.id);

        await run(PUBLISH_MENU, { revisionId: menu.id, token: details.data.token });
        const published = await run(GET_MENU, { menuId: menu.menuId, revision: "published" });
        expect(published.data.navigationMenus.getMenu.error).toBeNull();
        expect(published.data.navigationMenus.getMenu.data.menu.id).toBe(menu.id);
        expect(published.data.navigationMenus.getMenu.data.menu.status).toBe("published");
    });

    it("accepts a null title on updateMenu", async () => {
        const menu = await createMenu("null-title");
        const details = await getDetails(menu.menuId);

        const response = await run(UPDATE_MENU, {
            input: { menuId: menu.menuId, token: details.data.token, title: null, tree }
        });
        const result = response.data.navigationMenus.updateMenu;
        expect(result.error).toBeNull();
        expect(result.data.menu.title).toBe("Menu null-title");
    });

    it("rejects an updateMenu that carries nothing to update", async () => {
        const menu = await createMenu("nothing");
        const details = await getDetails(menu.menuId);

        const response = await run(UPDATE_MENU, {
            input: { menuId: menu.menuId, token: details.data.token }
        });
        const error = response.data.navigationMenus.updateMenu.error;
        expect(error.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(error.message).toMatch(/Nothing to update/);
    });

    it("returns NavigationMenus/Menu/Stale with a cause for a stale token", async () => {
        const menu = await createMenu("stale-menu");
        const first = await getDetails(menu.menuId);
        const stale = first.data.token;

        const update = await run(UPDATE_MENU, {
            input: { menuId: menu.menuId, title: "First", token: stale }
        });
        expect(update.data.navigationMenus.updateMenu.error).toBeNull();

        const second = await run(UPDATE_MENU, {
            input: { menuId: menu.menuId, title: "Second", token: stale }
        });
        const error = second.data.navigationMenus.updateMenu.error;
        expect(error.code).toBe("NavigationMenus/Menu/Stale");
        expect(error.data.cause).toBe("editor");
        expect(error.data.savedOn).toEqual(expect.any(String));
        expect(error.data).toHaveProperty("savedBy");
    });

    it("returns tree issues with the node id for an invalid tree", async () => {
        const response = await run(CREATE_MENU, {
            input: {
                title: "Broken",
                slug: "broken",
                tree: [
                    {
                        id: "node-cccccc",
                        type: "external",
                        title: "No url",
                        data: {},
                        extensions: {},
                        children: []
                    }
                ]
            }
        });
        const error = response.data.navigationMenus.createMenu.error;
        expect(error.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(error.data.issues[0].nodeId).toBe("node-cccccc");
    });

    it("rejects a publishMenu mutation carrying an origin argument", async () => {
        const menu = await createMenu("origin-menu");
        const details = await getDetails(menu.menuId);
        const response = await run(PUBLISH_MENU_WITH_ORIGIN, {
            revisionId: menu.id,
            token: details.data.token,
            origin: "system"
        });
        expect(response.data).toBeUndefined();
        expect(response.errors[0].message).toMatch(/origin/);
    });

    it("does not expose systemStamp on the menu type", async () => {
        const menu = await createMenu("stamp-menu");
        const response = await run(GET_MENU_SYSTEM_STAMP, { menuId: menu.menuId });
        expect(response.data).toBeUndefined();
        expect(response.errors[0].message).toMatch(/systemStamp/);
    });

    it("returns NavigationMenus/MenuGroup/SlugTaken when changing to a taken slug", async () => {
        await createMenu("slug-one");
        const second = await createMenu("slug-two");
        const details = await getDetails(second.menuId);

        const response = await run(CHANGE_MENU_SLUG, {
            groupId: details.data.group.groupId,
            slug: "slug-one"
        });
        expect(response.data.navigationMenus.changeMenuSlug.error.code).toBe(
            "NavigationMenus/MenuGroup/SlugTaken"
        );
    });

    it("changes the slug of a menu group", async () => {
        const menu = await createMenu("slug-before");
        const details = await getDetails(menu.menuId);

        const response = await run(CHANGE_MENU_SLUG, {
            groupId: details.data.group.groupId,
            slug: "slug-after"
        });
        const result = response.data.navigationMenus.changeMenuSlug;
        expect(result.error).toBeNull();
        expect(result.data.slug).toBe("slug-after");
    });

    it("refuses to delete the published revision", async () => {
        const menu = await createMenu("published-del");
        const details = await getDetails(menu.menuId);
        await run(PUBLISH_MENU, { revisionId: menu.id, token: details.data.token });

        const response = await run(DELETE_MENU_REVISION, { revisionId: menu.id });
        expect(response.data.navigationMenus.deleteMenuRevision.error.code).toBe(
            "NavigationMenus/MenuRevision/PublishedDelete"
        );
    });

    it("returns NavigationMenus/Menu/NotAuthorized from createMenu for a read-only caller", async () => {
        const readOnly = useGraphQLHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r" }]
        });
        const [response] = await readOnly.invoke({
            body: {
                query: CREATE_MENU,
                variables: { input: { title: "Nope", slug: "nope" } }
            }
        });
        expect(response.data.navigationMenus.createMenu.error.code).toBe(
            "NavigationMenus/Menu/NotAuthorized"
        );
    });

    it("lists the registered node types", async () => {
        const response = await run(LIST_NODE_TYPES);
        const result = response.data.navigationMenus.listNodeTypes;
        expect(result.error).toBeNull();
        const types = result.data.map((item: TypeRow) => item.type);
        expect(types).toEqual(expect.arrayContaining(["group", "external"]));
        const groupOf = (type: string) =>
            result.data.find((item: TypeRow) => item.type === type).group;
        expect(groupOf("group")).toBe("Basic");
        expect(groupOf("external")).toBe("Basic");
        expect(groupOf("describable")).toBe("Test group");
        expect(groupOf("ungrouped")).toBeNull();
        expect(result.data[0]).toEqual({
            type: expect.any(String),
            label: expect.any(String),
            group: expect.toBeOneOf([expect.any(String), null]),
            languageAware: expect.any(Boolean),
            expands: expect.any(Boolean),
            overridableSettings: expect.any(Array)
        });
    });

    it("describes a node type", async () => {
        const response = await run(DESCRIBE_NODE_TYPE, {
            type: "describable",
            input: { a: 1 }
        });
        const result = response.data.navigationMenus.describeNodeType;
        expect(result.error).toBeNull();
        expect(result.data).toEqual({ fields: [{ id: "path" }], echo: { a: 1 } });
    });

    it("returns the error of a node type whose describe throws", async () => {
        const response = await run(DESCRIBE_NODE_TYPE, { type: "throwingDescribe" });
        const result = response.data.navigationMenus.describeNodeType;
        expect(result.data).toBeNull();
        expect(result.error.message).toBe("Describe backend is down.");
    });

    it("allows describeNodeType with settings read only", async () => {
        const settingsRead = useGraphQLHandler({
            permissions: [{ name: "navigationMenus.settings", rwd: "r" }],
            register: container => {
                container.register(DescribableNodeType);
            }
        });
        const [response] = await settingsRead.invoke({
            body: { query: DESCRIBE_NODE_TYPE, variables: { type: "describable" } }
        });
        const result = response.data.navigationMenus.describeNodeType;
        expect(result.error).toBeNull();
        expect(result.data).toEqual({ fields: [{ id: "path" }], echo: {} });
    });

    it("returns NavigationMenus/Menu/NotFound when describing an unknown type or a type without describe", async () => {
        for (const type of ["external", "doesNotExist"]) {
            const response = await run(DESCRIBE_NODE_TYPE, { type });
            const result = response.data.navigationMenus.describeNodeType;
            expect(result.data).toBeNull();
            expect(result.error.code).toBe("NavigationMenus/Menu/NotFound");
        }
    });

    it("returns NavigationMenus/Menu/NotAuthorized from the node type and field queries without read permission", async () => {
        const denied = useGraphQLHandler({ permissions: [] });
        const [types] = await denied.invoke({ body: { query: LIST_NODE_TYPES } });
        expect(types.data.navigationMenus.listNodeTypes.error.code).toBe(
            "NavigationMenus/Menu/NotAuthorized"
        );
        const [described] = await denied.invoke({
            body: { query: DESCRIBE_NODE_TYPE, variables: { type: "describable" } }
        });
        expect(described.data.navigationMenus.describeNodeType.error.code).toBe(
            "NavigationMenus/Menu/NotAuthorized"
        );
        const [fields] = await denied.invoke({ body: { query: LIST_NODE_FIELDS } });
        expect(fields.data.navigationMenus.listNodeFields.error.code).toBe(
            "NavigationMenus/Menu/NotAuthorized"
        );
    });

    it("lists no node fields when no extensions are registered", async () => {
        const response = await run(LIST_NODE_FIELDS);
        const result = response.data.navigationMenus.listNodeFields;
        expect(result.error).toBeNull();
        expect(result.data).toEqual({ fields: [], layout: [] });
    });
});

describe("Navigation menus GraphQL: revisions written by sync", () => {
    const handler = useGraphQLHandler({
        register: container => {
            container.registerDecorator(FailingSyncStateReadsDecorator);
        }
    });

    const run = async (query: string, variables?: Record<string, unknown>) => {
        const [response] = await handler.invoke({ body: { query, variables } });
        return response;
    };

    const syncStatesOf = async () => {
        const { container } = await useHandler().handle();
        return container.resolve(SyncStateRepository);
    };

    const listRevisions = async (menuId: string): Promise<RevisionRow[]> => {
        const response = await run(LIST_MENU_REVISIONS, { menuId });
        const result = response.data.navigationMenus.listMenuRevisions;
        expect(result.error).toBeNull();
        return result.data;
    };

    const bySyncOf = async (menuId: string) => {
        const revisions = await listRevisions(menuId);
        return revisions.map(revision => [revision.version, revision.bySync]);
    };

    /** Revision 1 published, revision 2 a draft saved by the editor. */
    const createTwoRevisions = async (slug: string) => {
        const created = await run(CREATE_MENU, { input: { title: "Main", slug, tree } });
        const first: WrittenRevision = created.data.navigationMenus.createMenu.data;
        const published = await run(PUBLISH_MENU, {
            revisionId: first.menu.id,
            token: first.token
        });
        const publishedResult: WrittenRevision = published.data.navigationMenus.publishMenu.data;
        const updated = await run(UPDATE_MENU, {
            input: { menuId: first.menu.menuId, title: "Main 2", token: publishedResult.token }
        });
        const second: WrittenRevision = updated.data.navigationMenus.updateMenu.data;
        expect(second.menu.version).toBe(2);
        return { menuId: first.menu.menuId, first, second };
    };

    it("marks the revision a sync wrote, not an editor-saved one, until an editor saves into it", async () => {
        syncStateReads.fail = false;
        const { menuId, second } = await createTwoRevisions("sync-written");
        const syncStates = await syncStatesOf();
        await syncStates.update(menuId, {
            systemSavedOn: second.menu.savedOn,
            systemWrite: { revisionId: second.menu.id, savedOn: second.menu.savedOn }
        });

        expect(await bySyncOf(menuId)).toEqual([
            [2, true],
            [1, false]
        ]);

        const edited = await run(UPDATE_MENU, {
            input: { menuId, title: "Main 3", token: second.token }
        });
        const editedResult: WrittenRevision = edited.data.navigationMenus.updateMenu.data;
        expect(editedResult.menu.id).toBe(second.menu.id);
        expect(editedResult.menu.savedOn).not.toBe(second.menu.savedOn);

        expect(await bySyncOf(menuId)).toEqual([
            [2, false],
            [1, false]
        ]);
    });

    it("falls back to systemSavedOn for the latest revision only when no system write is stored", async () => {
        syncStateReads.fail = false;
        const { menuId, second } = await createTwoRevisions("sync-fallback");
        const syncStates = await syncStatesOf();
        await syncStates.update(menuId, { systemSavedOn: second.menu.savedOn });

        expect(await bySyncOf(menuId)).toEqual([
            [2, true],
            [1, false]
        ]);

        // A rollback publish copies the latest `savedOn` onto the older revision.
        const published = await run(PUBLISH_MENU, {
            revisionId: second.menu.id,
            token: second.token
        });
        const publishedResult: WrittenRevision = published.data.navigationMenus.publishMenu.data;
        const rolledBack = await run(PUBLISH_MENU, {
            revisionId: `${menuId}#0001`,
            token: publishedResult.token
        });
        expect(rolledBack.data.navigationMenus.publishMenu.error).toBeNull();
        const revisions = await listRevisions(menuId);
        expect(revisions[1].savedOn).toBe(revisions[0].savedOn);
        expect(revisions[0].savedOn).toBe(second.menu.savedOn);

        expect(await bySyncOf(menuId)).toEqual([
            [2, true],
            [1, false]
        ]);

        // A stored system write of another revision turns the fallback off.
        await syncStates.update(menuId, {
            systemWrite: { revisionId: `${menuId}#0009`, savedOn: second.menu.savedOn }
        });

        expect(await bySyncOf(menuId)).toEqual([
            [2, false],
            [1, false]
        ]);
    });

    it("marks no revision of a menu without a sync state", async () => {
        syncStateReads.fail = false;
        const { menuId } = await createTwoRevisions("sync-none");

        expect(await bySyncOf(menuId)).toEqual([
            [2, false],
            [1, false]
        ]);
    });

    it("fails when the sync state read fails", async () => {
        syncStateReads.fail = false;
        const { menuId } = await createTwoRevisions("sync-failed");
        syncStateReads.fail = true;

        const response = await run(LIST_MENU_REVISIONS, { menuId });
        syncStateReads.fail = false;

        const result = response.data.navigationMenus.listMenuRevisions;
        expect(result.data).toBeNull();
        expect(result.error.code).toBe("NavigationMenus/Menu/PersistenceError");
    });
});
