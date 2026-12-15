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
import { TrashPageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { CreateMenuUseCase } from "@webiny/navigation-menus/api/features/CreateMenu/abstractions/index.js";
import { PublishMenuUseCase } from "@webiny/navigation-menus/api/features/PublishMenu/abstractions/index.js";
import { GetWebsiteMenuUseCase } from "@webiny/navigation-menus/api/features/GetWebsiteMenu/abstractions.js";
import type { BuildGroupTaskInput } from "@webiny/navigation-menus/api/features/BuildGroupTask/types.js";
import { useHandler } from "./../helpers/useHandler.js";
import { createLanguage } from "./../helpers/createLanguage.js";
import { runBuildTask } from "@webiny/navigation-menus/testing/index.js";
import type { NoopTaskService } from "@webiny/navigation-menus/testing/index.js";

const MENU_SLUG = "main";

describe("website builder node types in a menu build", () => {
    let context: ApiCoreContext;

    const unwrap = <T, E>(result: Result<T, E>): T => {
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const tasks = () => context.container.resolve(TaskService) as unknown as NoopTaskService;

    const publishPage = async (title: string, path: string, language?: string) => {
        const page = unwrap(
            await context.container.resolve(CreatePageUseCase).execute({
                properties: language ? { title, path, language } : { title, path },
                metadata: {},
                bindings: {},
                elements: [],
                location: { folderId: "root" }
            })
        );
        unwrap(await context.container.resolve(PublishPageUseCase).execute({ id: page.id }));
        return page;
    };

    const triggeredInput = (index: number): BuildGroupTaskInput => {
        const input = tasks().triggered[index].input as BuildGroupTaskInput;
        return input;
    };

    const buildLatestTriggered = async () => {
        const input = triggeredInput(tasks().triggered.length - 1);
        return runBuildTask(context.container, { input });
    };

    const readMenu = async (language?: string) => {
        return unwrap(
            await context.container
                .resolve(GetWebsiteMenuUseCase)
                .execute({ slug: MENU_SLUG, language })
        );
    };

    beforeEach(async () => {
        context = await useHandler({ navigationMenus: true }).handler();
    });

    it("should build page and page list nodes and rebuild when a page is trashed", async () => {
        const about = await publishPage("About", "/about");
        await publishPage("Post A", "/blog/a");

        const tree: NavigationMenuNode[] = [
            {
                id: "about-node",
                type: "wbPage",
                title: "About us",
                data: { entryId: about.entryId, rootEntryId: about.entryId },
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
        const created = unwrap(
            await context.container
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: MENU_SLUG, tree })
        );
        unwrap(
            await context.container
                .resolve(PublishMenuUseCase)
                .execute({ revisionId: created.menu.id, token: created.token })
        );

        const first = await buildLatestTriggered();
        expect(first[first.length - 1].status).toBe("done");

        const built = await readMenu();
        expect(built.nodes.map(node => node.path)).toEqual(["/about", null]);
        const blog = built.nodes.find(node => node.id === "blog-node");
        expect(blog?.title).toBe("Blog");
        expect(blog?.children.map(child => child.path)).toEqual(["/blog/a"]);
        expect(blog?.children.every(child => child.generated)).toBe(true);

        const triggeredBefore = tasks().triggered.length;
        unwrap(await context.container.resolve(TrashPageUseCase).execute({ id: about.id }));
        expect(tasks().triggered.length).toBeGreaterThan(triggeredBefore);
        expect(triggeredInput(tasks().triggered.length - 1).groupKey).toBe(
            triggeredInput(triggeredBefore - 1).groupKey
        );

        await buildLatestTriggered();

        const rebuilt = await readMenu();
        expect(rebuilt.nodes.some(node => node.path === "/about")).toBe(false);
        expect(
            rebuilt.nodes.find(node => node.id === "blog-node")?.children.map(child => child.path)
        ).toEqual(["/blog/a"]);
    });

    it("should list only pages in the language of the menu", async () => {
        await createLanguage(context, { name: "English", code: "en" });
        await createLanguage(context, { name: "German", code: "de" });
        await publishPage("De post", "/de/blog/a", "de");
        await publishPage("En post", "/blog/b", "en");

        const tree: NavigationMenuNode[] = [
            {
                id: "list-node",
                type: "wbPageList",
                title: "All posts",
                data: {},
                expandPlacement: "children",
                extensions: {},
                children: []
            }
        ];
        const created = unwrap(
            await context.container
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main de", slug: MENU_SLUG, language: "de", tree })
        );
        unwrap(
            await context.container
                .resolve(PublishMenuUseCase)
                .execute({ revisionId: created.menu.id, token: created.token })
        );

        const built = await buildLatestTriggered();
        expect(built[built.length - 1].status).toBe("done");

        const menu = await readMenu("de");
        const list = menu.nodes.find(node => node.id === "list-node");
        expect(list?.children.map(child => child.path)).toEqual(["/de/blog/a"]);
    });
});
