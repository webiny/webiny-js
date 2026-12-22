import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Result } from "@webiny/feature/api";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import type { NavigationMenuNode } from "@webiny/navigation-menus/api/contracts/index.js";
import { CreatePageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { TranslatePageUseCase } from "@webiny/api-website-builder/features/pages/TranslatePage/index.js";
import { CreateMenuUseCase } from "@webiny/navigation-menus/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "@webiny/navigation-menus/api/features/CreateMenuCopy/abstractions.js";
import { PublishMenuUseCase } from "@webiny/navigation-menus/api/features/PublishMenu/abstractions/index.js";
import { GetWebsiteMenuUseCase } from "@webiny/navigation-menus/api/features/GetWebsiteMenu/abstractions.js";
import { ListLatestMenusRepository } from "@webiny/navigation-menus/api/features/ListLatestMenus/abstractions.js";
import { TriggerGroupBuild } from "@webiny/navigation-menus/api/features/TriggerGroupBuild/abstractions.js";
import type { BuildGroupTaskInput } from "@webiny/navigation-menus/api/features/BuildGroupTask/types.js";
import { StoredMenuReader } from "@webiny/navigation-menus/api/domain/StoredMenuReader.js";
import type { NavigationMenu } from "@webiny/navigation-menus/api/domain/NavigationMenu.js";
import { runBuildTask } from "@webiny/navigation-menus/testing/index.js";
import type { NoopTaskService } from "@webiny/navigation-menus/testing/index.js";
import { useHandler } from "./../helpers/useHandler.js";
import { createLanguage } from "./../helpers/createLanguage.js";

describe("website builder nodes in language copies", () => {
    let context: ApiCoreContext;

    const unwrap = <T, E>(result: Result<T, E>): T => {
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const tasks = () => context.container.resolve(TaskService) as unknown as NoopTaskService;

    const createPage = async (title: string, path: string, language: string) => {
        return unwrap(
            await context.container.resolve(CreatePageUseCase).execute({
                properties: { title, path, language },
                metadata: {},
                bindings: {},
                elements: [],
                location: { folderId: "root" }
            })
        );
    };

    const publishPage = async (id: string) => {
        unwrap(await context.container.resolve(PublishPageUseCase).execute({ id }));
    };

    const translatePage = async (pageId: string, languageCode: string) => {
        return unwrap(
            await context.container
                .resolve(TranslatePageUseCase)
                .execute({ pageId, languageCode, folderId: `${languageCode}-folder` })
        );
    };

    /** Runs every task started from `from` on. */
    const runTriggered = async (from: number) => {
        for (const task of tasks().triggered.slice(from)) {
            const input = task.input as BuildGroupTaskInput;
            await runBuildTask(context.container, { input });
        }
    };

    const build = async (groupId: string) => {
        const from = tasks().triggered.length;
        unwrap(
            await context.container.resolve(TriggerGroupBuild).execute({ groupKeys: [groupId] })
        );
        await runTriggered(from);
    };

    const createPublishedMenu = async (
        slug: string,
        language: string,
        tree: NavigationMenuNode[]
    ): Promise<NavigationMenu> => {
        const created = unwrap(
            await context.container
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug, language, tree })
        );
        const from = tasks().triggered.length;
        unwrap(
            await context.container
                .resolve(PublishMenuUseCase)
                .execute({ revisionId: created.menu.id, token: created.token })
        );
        await runTriggered(from);
        return created.menu;
    };

    const clone = async (menuId: string, language: string): Promise<NavigationMenu> => {
        return unwrap(
            await context.container
                .resolve(CreateMenuCopyUseCase)
                .execute({ menuId, language, syncMode: "publish" })
        ).menu;
    };

    const latestOf = async (menuId: string): Promise<NavigationMenu> => {
        const stored = unwrap(
            await context.container.resolve(ListLatestMenusRepository).execute([menuId])
        );
        return unwrap(StoredMenuReader.toMenus(stored))[0];
    };

    const nodeOf = (menu: NavigationMenu, id: string): NavigationMenuNode => {
        const node = menu.tree.find(item => item.id === id);
        expect(node).toBeDefined();
        return node!;
    };

    const readMenu = async (slug: string, language: string) => {
        return unwrap(
            await context.container.resolve(GetWebsiteMenuUseCase).execute({ slug, language })
        );
    };

    beforeEach(async () => {
        context = await useHandler({ navigationMenus: true }).handler();
        await createLanguage(context, { name: "English", code: "en", isDefault: true });
        await createLanguage(context, { name: "German", code: "de" });
    });

    it("should map pages and page lists into a copy and re-map a page once its translation is published", async () => {
        const about = await createPage("About", "/about", "en");
        await publishPage(about.id);
        const aboutDe = await translatePage(about.id, "de");
        await publishPage(aboutDe.id);
        const contact = await createPage("Contact", "/contact", "en");
        await publishPage(contact.id);
        const postEn = await createPage("Post", "/blog/a", "en");
        await publishPage(postEn.id);
        const postDe = await createPage("Beitrag", "/de/blog/a", "de");
        await publishPage(postDe.id);

        const tree: NavigationMenuNode[] = [
            {
                id: "about-node",
                type: "wbPage",
                title: "About",
                data: { entryId: about.entryId, rootEntryId: about.entryId },
                extensions: {},
                children: []
            },
            {
                id: "contact-node",
                type: "wbPage",
                title: "Contact",
                data: { entryId: contact.entryId, rootEntryId: contact.entryId },
                extensions: {},
                children: []
            },
            {
                id: "blog-node",
                type: "wbPageList",
                title: "Blog",
                data: { where: { path_startsWith: "/blog/" } },
                expandPlacement: "children",
                extensions: {},
                children: []
            }
        ];
        const root = await createPublishedMenu("main", "en", tree);

        const copy = await clone(root.menuId, "de");
        const cloned = await latestOf(copy.menuId);
        expect(nodeOf(cloned, "about-node").data).toEqual({
            entryId: aboutDe.entryId,
            rootEntryId: about.entryId
        });
        expect(nodeOf(cloned, "about-node").missingTranslation).toBeFalsy();
        expect(nodeOf(cloned, "contact-node").missingTranslation).toBe(true);
        expect(nodeOf(cloned, "blog-node").data).toMatchObject({
            where: { path_startsWith: "/de/blog/" }
        });

        await build(root.menuId);
        const built = await readMenu("main", "de");
        expect(built.nodes.find(node => node.id === "about-node")?.path).toBe("/de/about");
        expect(
            built.nodes.find(node => node.id === "blog-node")?.children.map(child => child.path)
        ).toEqual(["/de/blog/a"]);

        // Publishing the missing translation starts a build that re-maps the node.
        const contactDe = await translatePage(contact.id, "de");
        const from = tasks().triggered.length;
        await publishPage(contactDe.id);
        expect(tasks().triggered.length).toBeGreaterThan(from);
        await runTriggered(from);

        const remapped = await latestOf(copy.menuId);
        expect(nodeOf(remapped, "contact-node").data).toEqual({
            entryId: contactDe.entryId,
            rootEntryId: contact.entryId
        });
        expect(nodeOf(remapped, "contact-node").missingTranslation).toBeFalsy();
        const rebuilt = await readMenu("main", "de");
        expect(rebuilt.nodes.find(node => node.id === "contact-node")?.path).toBe("/de/contact");
    });

    it("should drop the language prefix of a page list copied into the default language", async () => {
        const postEn = await createPage("Post", "/blog/a", "en");
        await publishPage(postEn.id);
        const postDe = await createPage("Beitrag", "/de/blog/a", "de");
        await publishPage(postDe.id);

        const root = await createPublishedMenu("main-de", "de", [
            {
                id: "blog-node",
                type: "wbPageList",
                title: "Blog",
                data: { where: { path_startsWith: "/de/blog/" } },
                expandPlacement: "children",
                extensions: {},
                children: []
            }
        ]);
        expect(
            (await readMenu("main-de", "de")).nodes[0].children.map(child => child.path)
        ).toEqual(["/de/blog/a"]);

        const copy = await clone(root.menuId, "en");
        expect(nodeOf(await latestOf(copy.menuId), "blog-node").data).toMatchObject({
            where: { path_startsWith: "/blog/" }
        });

        await build(root.menuId);
        expect(
            (await readMenu("main-de", "en")).nodes[0].children.map(child => child.path)
        ).toEqual(["/blog/a"]);
    });
});
