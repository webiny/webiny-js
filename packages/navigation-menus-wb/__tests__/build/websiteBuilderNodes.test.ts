import { beforeEach, describe, expect, it } from "vitest";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import {
    CreatePageUseCase,
    PublishPageUseCase,
    TrashPageUseCase
} from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { CreateMenuUseCase } from "@webiny/navigation-menus/api/features/CreateMenu/abstractions.js";
import { PublishMenuUseCase } from "@webiny/navigation-menus/api/features/PublishMenu/abstractions.js";
import { GetWebsiteMenuUseCase } from "@webiny/navigation-menus/api/features/GetWebsiteMenu/abstractions.js";
import type { BuildGroupTaskInput } from "@webiny/navigation-menus/api/features/BuildGroupTask/types.js";
import { useHandler } from "./../helpers/useHandler.js";
import { runBuildTask } from "./../helpers/runBuildTask.js";
import type { NoopTaskService } from "./../helpers/NoopTaskService.js";

const MENU_SLUG = "main";

describe("website builder node types in a menu build", () => {
    let context: ApiCoreContext;

    const unwrap = <T>(result: { isFail(): boolean; error?: unknown; value?: T }): T => {
        if (result.isFail()) {
            throw result.error;
        }
        return result.value as T;
    };

    const tasks = () => context.container.resolve(TaskService) as unknown as NoopTaskService;

    const publishPage = async (title: string, path: string) => {
        const page = unwrap(
            await context.container.resolve(CreatePageUseCase).execute({
                properties: { title, path },
                metadata: {},
                bindings: {},
                elements: [],
                location: { folderId: "root" }
            })
        );
        unwrap(await context.container.resolve(PublishPageUseCase).execute({ id: page.id }));
        return page;
    };

    const buildLatestTriggered = async () => {
        const triggered = tasks().triggered;
        const input = triggered[triggered.length - 1].input as BuildGroupTaskInput;
        return runBuildTask(context.container, { input });
    };

    const readMenu = async () => {
        return unwrap(
            await context.container.resolve(GetWebsiteMenuUseCase).execute({ slug: MENU_SLUG })
        );
    };

    beforeEach(async () => {
        context = await useHandler({ navigationMenus: true, languages: false }).handler();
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
        const groupKey = (input: unknown) => (input as BuildGroupTaskInput).groupKey;
        expect(groupKey(tasks().triggered[tasks().triggered.length - 1].input)).toBe(
            groupKey(tasks().triggered[triggeredBefore - 1].input)
        );

        await buildLatestTriggered();

        const rebuilt = await readMenu();
        expect(rebuilt.nodes.some(node => node.path === "/about")).toBe(false);
        expect(
            rebuilt.nodes.find(node => node.id === "blog-node")?.children.map(child => child.path)
        ).toEqual(["/blog/a"]);
    });
});
