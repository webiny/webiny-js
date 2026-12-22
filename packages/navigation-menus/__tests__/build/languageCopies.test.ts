import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { runBuildTask } from "~/testing/index.js";
import { NoopTaskService } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { PublishMenuUseCase } from "~/api/features/PublishMenu/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/api/features/UnpublishMenu/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/api/features/DetachMenuCopy/abstractions.js";
import { DeleteMenuUseCase } from "~/api/features/DeleteMenu/abstractions/index.js";
import { GetWebsiteMenuUseCase } from "~/api/features/GetWebsiteMenu/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";

const link = (
    id: string,
    title: string,
    children: NavigationMenuNode[] = []
): NavigationMenuNode => ({
    id,
    type: "testLink",
    title,
    data: { url: `/${id}`, ref: id },
    extensions: {},
    children
});

const aboutNode: NavigationMenuNode = {
    id: "node-about1",
    type: "testPage",
    title: "About",
    data: { pageId: "page-1" },
    extensions: {},
    children: []
};

/** A group with a page and a link, a node the `de` editor deletes, a node the root removes later. */
const rootTree: NavigationMenuNode[] = [
    {
        id: "node-group1",
        type: "group",
        title: "Company",
        data: {},
        extensions: {},
        children: [aboutNode, link("node-home01", "Home")]
    },
    link("node-blog01", "Blog"),
    link("node-servic", "Services")
];

/** "About" renamed, a child added under "Blog", "Services" removed. */
const changedRootTree: NavigationMenuNode[] = [
    {
        ...rootTree[0],
        children: [{ ...aboutNode, title: "About us" }, link("node-home01", "Home")]
    },
    link("node-blog01", "Blog", [link("node-archiv", "Archive")])
];

/** `changedRootTree` with "FAQ" added. */
const secondRootTree: NavigationMenuNode[] = [...changedRootTree, link("node-faq001", "FAQ")];

const germanTitles: Record<string, string> = {
    "node-group1": "Firma",
    "node-about1": "Über uns",
    "node-home01": "Startseite",
    "node-blog01": "Blog-DE",
    "node-servic": "Leistungen"
};

const setup = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
            c.register(TestPageNodeType);
        }
    }).handle();
    return {
        container,
        tasks: container.resolve(TaskService) as unknown as NoopTaskService,
        records: container.resolve(MenuSettingsRecordRepository),
        latestMenus: container.resolve(ListLatestMenusRepository),
        publishedMenus: container.resolve(ListPublishedMenusRepository)
    };
};

type Context = Awaited<ReturnType<typeof setup>>;

/** Runs every task started from `from` on. */
const runTriggered = async (ctx: Context, from: number) => {
    for (const task of ctx.tasks.triggered.slice(from)) {
        const input = task.input as BuildGroupTaskInput;
        await runBuildTask(ctx.container, { input });
    }
};

/** Triggers a build of the group and runs it. */
const build = async (ctx: Context, groupId: string) => {
    const from = ctx.tasks.triggered.length;
    const triggered = await ctx.container
        .resolve(TriggerGroupBuild)
        .execute({ groupKeys: [groupId] });
    expect(triggered.isOk()).toBe(true);
    await runTriggered(ctx, from);
};

const latestOf = async (ctx: Context, menuId: string): Promise<NavigationMenu> => {
    const stored = await ctx.latestMenus.execute([menuId]);
    return StoredMenuReader.toMenus(stored.value!).value![0];
};

const publishedOf = async (ctx: Context, menuId: string): Promise<NavigationMenu | null> => {
    const stored = await ctx.publishedMenus.execute([menuId]);
    return StoredMenuReader.toMenus(stored.value!).value![0] ?? null;
};

const createClone = async (
    ctx: Context,
    menuId: string,
    language: string,
    syncMode: NavigationMenuSyncMode
): Promise<NavigationMenu> => {
    const result = await ctx.container
        .resolve(CreateMenuCopyUseCase)
        .execute({ menuId, language, syncMode });
    expect(result.isOk()).toBe(true);
    return result.value!.menu;
};

/** An editor save; returns the index of the first task it started. */
const saveTree = async (ctx: Context, menuId: string, tree: NavigationMenuNode[]) => {
    const from = ctx.tasks.triggered.length;
    const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
        menuId,
        token: await tokenOf(ctx.container, menuId),
        tree
    });
    expect(saved.isOk()).toBe(true);
    return from;
};

/** An editor publish of the latest revision, then every build it started. */
const publish = async (ctx: Context, menuId: string) => {
    const from = ctx.tasks.triggered.length;
    const latest = await latestOf(ctx, menuId);
    const published = await ctx.container.resolve(PublishMenuUseCase).execute({
        revisionId: latest.id,
        token: await tokenOf(ctx.container, menuId)
    });
    expect(published.isOk()).toBe(true);
    await runTriggered(ctx, from);
};

const readWebsite = (ctx: Context, slug: string, language: string) =>
    ctx.container.resolve(GetWebsiteMenuUseCase).execute({ slug, language });

const findNode = (tree: NavigationMenuNode[], id: string): NavigationMenuNode | undefined => {
    for (const node of tree) {
        if (node.id === id) {
            return node;
        }
        const child = findNode(node.children, id);
        if (child) {
            return child;
        }
    }
    return undefined;
};

const allIds = (tree: NavigationMenuNode[]): string[] =>
    tree.flatMap(node => [node.id, ...allIds(node.children)]);

/** The copy's titles, flags cleared. */
const translated = (
    tree: NavigationMenuNode[],
    titles: Record<string, string>
): NavigationMenuNode[] =>
    tree.map(node => ({
        ...node,
        title: Object.hasOwn(titles, node.id) ? titles[node.id] : node.title,
        needsTranslation: false,
        children: translated(node.children, titles)
    }));

/** The tree without the node with the given id. */
const without = (tree: NavigationMenuNode[], id: string): NavigationMenuNode[] =>
    tree
        .filter(node => node.id !== id)
        .map(node => ({ ...node, children: without(node.children, id) }));

describe("language copies end to end", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de", fr: "page-1-fr", it: "page-1-it" };
        // The detached `fr` menu is the source of the `it` clone.
        testPageTranslations["page-1-fr"] = { it: "page-1-it" };
    });

    it("clones, translates, syncs, unpublishes, detaches and deletes language copies", async () => {
        const ctx = await setup();

        // Root `en`, published.
        const created = await ctx.container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Main", slug: "main", language: "en", tree: rootTree });
        expect(created.isOk()).toBe(true);
        const root = created.value!.menu;
        const groupId = root.menuId;
        await publish(ctx, root.menuId);
        expect((await readWebsite(ctx, "main", "en")).isOk()).toBe(true);

        // Clones: `de` waits for translation, `fr` publishes.
        const de = await createClone(ctx, root.menuId, "de", "publishWhenTranslated");
        const fr = await createClone(ctx, root.menuId, "fr", "publish");
        await build(ctx, groupId);

        const frLive = await readWebsite(ctx, "main", "fr");
        expect(frLive.isOk()).toBe(true);
        expect(frLive.value!.language).toBe("fr");
        expect(frLive.value!.nodes.map(node => node.title)).toEqual([
            "Company",
            "Blog",
            "Services"
        ]);
        // `testPage` resolves without a URL, so the website leaves it out; its text is checked on the published tree.
        expect(frLive.value!.nodes[0].children.map(node => node.title)).toEqual(["Home"]);
        expect(findNode((await publishedOf(ctx, fr.menuId))!.tree, "node-about1")).toMatchObject({
            title: "About",
            data: { pageId: "page-1-fr" }
        });
        const deOffline = await readWebsite(ctx, "main", "de");
        expect(deOffline.isFail()).toBe(true);
        expect(deOffline.error!.code).toBe("NavigationMenus/Menu/NotFound");
        expect(await publishedOf(ctx, de.menuId)).toBeNull();

        // The `de` editor translates every node: the save starts a build that publishes `de`.
        const deClone = await latestOf(ctx, de.menuId);
        const translateFrom = await saveTree(
            ctx,
            de.menuId,
            translated(deClone.tree, germanTitles)
        );
        expect(ctx.tasks.triggered.length).toBeGreaterThan(translateFrom);
        const lastTriggered = ctx.tasks.triggered[ctx.tasks.triggered.length - 1];
        const lastInput = lastTriggered.input as BuildGroupTaskInput;
        expect(lastInput.groupKey).toBe(groupId);
        await runTriggered(ctx, translateFrom);

        const deLive = await readWebsite(ctx, "main", "de");
        expect(deLive.isOk()).toBe(true);
        expect(deLive.value!.nodes.map(node => node.title)).toEqual([
            "Firma",
            "Blog-DE",
            "Leistungen"
        ]);
        expect(deLive.value!.nodes[0].children.map(node => node.title)).toEqual(["Startseite"]);
        const dePublished = (await publishedOf(ctx, de.menuId))!;
        expect(findNode(dePublished.tree, "node-about1")?.title).toBe("Über uns");
        expect(dePublished.id).toBe((await latestOf(ctx, de.menuId)).id);

        // The `de` editor deletes "Blog" (a tombstone) and adds a copy-only node under "Services".
        const deTranslated = await latestOf(ctx, de.menuId);
        const deEdited = without(deTranslated.tree, "node-blog01").map(node =>
            node.id === "node-servic"
                ? { ...node, children: [link("node-impres", "Impressum")] }
                : node
        );
        await saveTree(ctx, de.menuId, deEdited);
        const deTombstoned = await latestOf(ctx, de.menuId);
        expect(deTombstoned.tree.map(node => node.id)).toEqual([
            "node-group1",
            "node-servic",
            "node-blog01"
        ]);
        expect(deTombstoned.tree[2].excludedFromSync).toBe(true);
        expect(findNode(deTombstoned.tree, "node-impres")?.sourceNodeId).toBeUndefined();

        // The root renames "About", adds a child under "Blog", removes "Services"; published.
        await saveTree(ctx, root.menuId, changedRootTree);
        await publish(ctx, root.menuId);

        const deSynced = await latestOf(ctx, de.menuId);
        expect(deSynced.tree.map(node => node.id)).toEqual([
            "node-group1",
            "node-impres",
            "node-blog01"
        ]);
        expect(findNode(deSynced.tree, "node-about1")).toMatchObject({
            title: "Über uns",
            data: { pageId: "page-1-de" },
            needsTranslation: true,
            sourceTitleBefore: "About"
        });
        expect(findNode(deSynced.tree, "node-home01")?.title).toBe("Startseite");
        expect(findNode(deSynced.tree, "node-home01")?.needsTranslation).toBeFalsy();
        expect(findNode(deSynced.tree, "node-impres")).toMatchObject({
            title: "Impressum",
            movedBySync: true
        });
        expect(deSynced.tree[2]).toMatchObject({
            id: "node-blog01",
            excludedFromSync: true,
            children: []
        });
        expect(findNode(deSynced.tree, "node-archiv")).toBeUndefined();
        expect(findNode(deSynced.tree, "node-servic")).toBeUndefined();

        // `de` stays live with its previous build until translated.
        expect((await publishedOf(ctx, de.menuId))!.id).toBe(dePublished.id);
        const deStillLive = await readWebsite(ctx, "main", "de");
        expect(deStillLive.value).toEqual(deLive.value);

        // Once the editor clears the flag, `de` publishes without the tombstone.
        const retranslateFrom = await saveTree(ctx, de.menuId, translated(deSynced.tree, {}));
        await runTriggered(ctx, retranslateFrom);
        expect((await publishedOf(ctx, de.menuId))!.id).toBe((await latestOf(ctx, de.menuId)).id);
        const deRetranslated = (await readWebsite(ctx, "main", "de")).value!;
        expect(deRetranslated.nodes.map(node => node.title)).toEqual(["Firma", "Impressum"]);

        // `fr` publishes the change.
        const frSynced = await latestOf(ctx, fr.menuId);
        expect((await publishedOf(ctx, fr.menuId))!.id).toBe(frSynced.id);
        const frChanged = (await readWebsite(ctx, "main", "fr")).value!;
        expect(frChanged.nodes.map(node => node.title)).toEqual(["Company", "Blog"]);
        expect(frChanged.nodes[0].children.map(node => node.title)).toEqual(["Home"]);
        // An untranslated copy title follows a source rename and stays flagged.
        expect(findNode(frSynced.tree, "node-about1")).toMatchObject({
            title: "About us",
            needsTranslation: true,
            sourceTitleBefore: "About"
        });
        expect(frChanged.nodes[1].children.map(node => node.title)).toEqual(["Archive"]);

        // The `fr` editor deletes "Home" (a tombstone).
        await saveTree(ctx, fr.menuId, without(frSynced.tree, "node-home01"));
        const frTombstoned = await latestOf(ctx, fr.menuId);
        expect(frTombstoned.tree[frTombstoned.tree.length - 1]).toMatchObject({
            id: "node-home01",
            excludedFromSync: true
        });

        // Unpublishing `fr` switches it to `draft`.
        const unpublishFrom = ctx.tasks.triggered.length;
        const unpublished = await ctx.container.resolve(UnpublishMenuUseCase).execute({
            menuId: fr.menuId,
            token: await tokenOf(ctx.container, fr.menuId)
        });
        expect(unpublished.isOk()).toBe(true);
        await runTriggered(ctx, unpublishFrom);
        expect((await ctx.records.get(fr.menuId)).value!.syncMode).toBe("draft");
        expect(await publishedOf(ctx, fr.menuId)).toBeNull();
        expect((await readWebsite(ctx, "main", "fr")).isFail()).toBe(true);

        // The next root publish syncs `fr` into its draft and does not publish it.
        await saveTree(ctx, root.menuId, secondRootTree);
        await publish(ctx, root.menuId);
        const frDraft = await latestOf(ctx, fr.menuId);
        expect(findNode(frDraft.tree, "node-faq001")?.sourceNodeId).toBe("node-faq001");
        expect(await publishedOf(ctx, fr.menuId)).toBeNull();
        expect((await readWebsite(ctx, "main", "fr")).isFail()).toBe(true);

        // Detach `fr` as `menu-fr` and publish it.
        const detached = await ctx.container
            .resolve(DetachMenuCopyUseCase)
            .execute({ menuId: fr.menuId, slug: "menu-fr" });
        expect(detached.isOk()).toBe(true);
        expect((await ctx.records.get(fr.menuId)).value!.source).toBeFalsy();
        await publish(ctx, fr.menuId);

        const frDetached = await readWebsite(ctx, "menu-fr", "fr");
        expect(frDetached.isOk()).toBe(true);
        expect(frDetached.value!.slug).toBe("menu-fr");
        expect(frDetached.value!.nodes.map(node => node.title)).toEqual(["Blog", "FAQ"]);
        // "Home" is a tombstone and "About" has no URL: the website leaves the empty group out.
        expect(frDetached.value!.nodes.some(node => node.id === "node-group1")).toBe(false);
        const frOld = await readWebsite(ctx, "main", "fr");
        expect(frOld.isFail()).toBe(true);
        expect(frOld.error!.code).toBe("NavigationMenus/Menu/NotFound");

        // A clone of the detached `fr` has no node deleted in `fr`.
        const italian = await createClone(ctx, fr.menuId, "it", "draft");
        expect(allIds(italian.tree)).not.toContain("node-home01");
        expect(allIds(italian.tree)).toEqual([
            "node-group1",
            "node-about1",
            "node-blog01",
            "node-archiv",
            "node-faq001"
        ]);
        expect(findNode(italian.tree, "node-about1")?.data).toEqual({ pageId: "page-1-it" });
        expect(allIds(italian.tree).some(id => findNode(italian.tree, id)?.excludedFromSync)).toBe(
            false
        );

        // The root cannot be deleted while `de` exists.
        const deleteMenu = ctx.container.resolve(DeleteMenuUseCase);
        const blocked = await deleteMenu.execute(root.menuId);
        expect(blocked.isFail()).toBe(true);
        expect(blocked.error!.code).toBe("NavigationMenus/Menu/HasCopies");

        expect((await deleteMenu.execute(de.menuId)).isOk()).toBe(true);
        expect((await deleteMenu.execute(root.menuId)).isOk()).toBe(true);
    });
});
