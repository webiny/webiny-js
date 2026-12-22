import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestExtraNodeType } from "~tests/helpers/buildNodeTypes.js";
import { buildFingerprintFailure } from "~tests/helpers/buildNodeTypes.js";
import { buildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { BuildFingerprint } from "~/api/features/BuildFingerprint/abstractions.js";
import { GetCodeChangesUseCase } from "~/api/features/GetCodeChanges/abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationBuildFingerprint } from "~/api/domain/resolvedMenu.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";

const node = (id: string, type = "testLink", model = "model-a"): NavigationMenuNode => ({
    id,
    type,
    title: id,
    data: { url: `/${id}`, ref: id, model },
    extensions: {},
    children: []
});

interface SeededBuild {
    menuId: string;
    stored: NavigationBuildFingerprint;
}

type FingerprintEdit = (stored: NavigationBuildFingerprint) => NavigationBuildFingerprint;

const keep: FingerprintEdit = stored => stored;

interface Seed {
    slug: string;
    tree: NavigationMenuNode[];
    publish?: boolean;
    edit?: FingerprintEdit;
}

const ListPageWithCursor = MenuBuildRepository.createDecorator({
    decorator: class ListPageWithCursorDecorator implements MenuBuildRepository.Interface {
        constructor(private readonly decoratee: MenuBuildRepository.Interface) {}
        get(key: Parameters<MenuBuildRepository.Interface["get"]>[0]) {
            return this.decoratee.get(key);
        }
        getMany(keys: Parameters<MenuBuildRepository.Interface["getMany"]>[0]) {
            return this.decoratee.getMany(keys);
        }
        listByGroup(groupId: string) {
            return this.decoratee.listByGroup(groupId);
        }
        listBySlug(slug: string) {
            return this.decoratee.listBySlug(slug);
        }
        async listPage(after: string | undefined, limit: number) {
            const result = await this.decoratee.listPage(after, limit);
            if (result.isFail()) {
                return result;
            }
            return Result.ok({ ...result.value, cursor: "more" });
        }
        save(build: Parameters<MenuBuildRepository.Interface["save"]>[0]) {
            return this.decoratee.save(build);
        }
        deleteMany(keys: Parameters<MenuBuildRepository.Interface["deleteMany"]>[0]) {
            return this.decoratee.deleteMany(keys);
        }
    },
    dependencies: []
});

const setup = async (permissions?: SecurityPermission[], withCursor = false) => {
    const { container } = await useHandler({
        permissions,
        register: (c: Container) => {
            c.register(TestLinkNodeType);
            c.register(TestExtraNodeType);
            if (withCursor) {
                c.registerDecorator(ListPageWithCursor);
            }
        }
    }).handle();
    return container;
};

/** Creates a menu, publishes it (unless told not to) and stores a build with an edited fingerprint. */
const seedBuild = async (container: Container, seed: Seed): Promise<SeededBuild> => {
    const created = await container
        .resolve(CreateMenuUseCase)
        .execute({ title: seed.slug, slug: seed.slug, tree: seed.tree });
    expect(created.isOk()).toBe(true);
    const menu = created.value!.menu;
    if (seed.publish !== false) {
        await publishLatest(container, menu.menuId);
    }
    const computed = await container.resolve(BuildFingerprint).compute(menu);
    const stored = (seed.edit ?? keep)(computed);
    const saved = await container.resolve(MenuBuildRepository).save({
        slug: seed.slug,
        menuId: menu.menuId,
        groupId: menu.menuId,
        fingerprint: stored,
        resolvedNodes: [],
        nodeIssues: {},
        generatedWatchIds: [],
        targetTitles: "{}",
        builtAt: new Date().toISOString()
    });
    expect(saved.isOk()).toBe(true);
    return { menuId: menu.menuId, stored };
};

describe("GetCodeChangesUseCase", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
    });

    it("reports nothing when nothing changed", async () => {
        const container = await setup();
        await seedBuild(container, { slug: "one", tree: [node("node-one")] });
        await seedBuild(container, { slug: "two", tree: [node("node-two")] });

        const result = await container.resolve(GetCodeChangesUseCase).execute();
        expect(result.value).toEqual({
            builtMenus: 2,
            outdatedMenus: 0,
            changes: [],
            truncated: false
        });
    });

    it("reports the contribution of the one menu that changed", async () => {
        const container = await setup();
        await seedBuild(container, {
            slug: "one",
            tree: [node("node-one", "testLink", "model-a")]
        });
        await seedBuild(container, {
            slug: "two",
            tree: [node("node-two", "testLink", "model-b")],
            edit: stored => ({
                ...stored,
                contributions: { ...stored.contributions, "testLink:models": "old" }
            })
        });

        const result = await container.resolve(GetCodeChangesUseCase).execute();
        expect(result.value).toEqual({
            builtMenus: 2,
            outdatedMenus: 1,
            changes: [{ part: "contributions", names: ["testLink:models"] }],
            truncated: false
        });
    });

    it("reports a node field registered after the build once for both menus", async () => {
        const container = await setup();
        const edit: FingerprintEdit = stored => ({ ...stored, nodeFields: "before-the-field" });
        await seedBuild(container, { slug: "one", tree: [node("node-one")], edit });
        await seedBuild(container, { slug: "two", tree: [node("node-two")], edit });

        const result = await container.resolve(GetCodeChangesUseCase).execute();
        expect(result.value!.builtMenus).toBe(2);
        expect(result.value!.outdatedMenus).toBe(2);
        expect(result.value!.changes).toEqual([{ part: "nodeFields", names: [] }]);
    });

    it("lists the changes sorted by part", async () => {
        const container = await setup();
        await seedBuild(container, {
            slug: "one",
            tree: [node("node-one", "testLink", "model-a")],
            edit: stored => ({
                ...stored,
                nodeFields: "before-the-field",
                contributions: { ...stored.contributions, "testLink:models": "old" }
            })
        });

        const result = await container.resolve(GetCodeChangesUseCase).execute();
        expect(result.value!.changes).toEqual([
            { part: "contributions", names: ["testLink:models"] },
            { part: "nodeFields", names: [] }
        ]);
    });

    it("reports a type registered after the build only for the menu that uses it", async () => {
        const container = await setup();
        await seedBuild(container, { slug: "one", tree: [node("node-one")] });
        await seedBuild(container, {
            slug: "two",
            tree: [node("node-two", "testExtra")],
            edit: stored => {
                const { testExtra: _removed, ...nodeTypes } = stored.nodeTypes;
                return { ...stored, nodeTypes };
            }
        });

        const result = await container.resolve(GetCodeChangesUseCase).execute();
        expect(result.value).toEqual({
            builtMenus: 2,
            outdatedMenus: 1,
            changes: [{ part: "nodeTypes", names: ["testExtra"] }],
            truncated: false
        });
    });

    it("skips the leftover build of an unpublished menu", async () => {
        const container = await setup();
        await seedBuild(container, { slug: "one", tree: [node("node-one")] });
        await seedBuild(container, {
            slug: "draft",
            tree: [node("node-draft")],
            publish: false,
            edit: stored => ({ ...stored, nodeFields: "old" })
        });

        const result = await container.resolve(GetCodeChangesUseCase).execute();
        expect(result.value).toEqual({
            builtMenus: 1,
            outdatedMenus: 0,
            changes: [],
            truncated: false
        });
    });

    it("calls a node type's fingerprint once and reads the published menus once", async () => {
        const container = await setup();
        await seedBuild(container, { slug: "one", tree: [node("node-one")] });
        await seedBuild(container, { slug: "two", tree: [node("node-two")] });
        await seedBuild(container, { slug: "three", tree: [node("node-three")] });
        buildNodeTypeCalls.fingerprint = {};

        const result = await container.resolve(GetCodeChangesUseCase).execute();
        expect(result.value!.builtMenus).toBe(3);
        expect(Object.keys(buildNodeTypeCalls.fingerprint)).toEqual(["testLink"]);
        expect(buildNodeTypeCalls.fingerprint.testLink).toHaveLength(1);
        expect(buildNodeTypeCalls.fingerprint.testLink[0]).toHaveLength(3);
    });

    it("reads published menus in one call", async () => {
        const container = await setup();
        await seedBuild(container, { slug: "one", tree: [node("node-one")] });
        await seedBuild(container, { slug: "two", tree: [node("node-two")] });
        const repository = container.resolve(ListPublishedMenusRepository);
        let calls = 0;
        const original = repository.execute.bind(repository);
        repository.execute = ids => {
            calls++;
            return original(ids);
        };

        await container.resolve(GetCodeChangesUseCase).execute();
        expect(calls).toBe(1);
    });

    it("returns the persistence error when a fingerprint throws", async () => {
        const container = await setup();
        await seedBuild(container, { slug: "one", tree: [node("node-one")] });
        try {
            buildFingerprintFailure.enabled = true;
            const result = await container.resolve(GetCodeChangesUseCase).execute();
            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(NavigationMenuPersistenceError);
            expect(result.error?.message).toBe("Models read failed.");
        } finally {
            resetBuildNodeTypeCalls();
        }
    });

    it("sets truncated when the page has a cursor", async () => {
        const container = await setup(undefined, true);
        await seedBuild(container, { slug: "one", tree: [node("node-one")] });

        const result = await container.resolve(GetCodeChangesUseCase).execute();
        expect(result.value).toEqual({
            builtMenus: 1,
            outdatedMenus: 0,
            changes: [],
            truncated: true
        });
    });
});
