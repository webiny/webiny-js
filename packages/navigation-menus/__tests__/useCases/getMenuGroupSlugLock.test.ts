import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { runBuildTask } from "~/testing/index.js";
import { NoopTaskService } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/api/features/UnpublishMenu/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GetMenuGroupSlugLockUseCase } from "~/api/features/GetMenuGroupSlugLock/abstractions.js";

const setup = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
        }
    }).handle();
    const created = await container.resolve(CreateMenuUseCase).execute({
        title: "Main",
        slug: "main",
        tree: [
            {
                id: "node-aaaaaa",
                type: "testLink",
                title: "Home",
                data: { url: "/" },
                extensions: {},
                children: []
            }
        ]
    });
    expect(created.isOk()).toBe(true);
    return {
        container: container as Container,
        menu: created.value!.menu,
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

type Context = Awaited<ReturnType<typeof setup>>;

const build = async (ctx: Context) => {
    const triggered = await ctx.container
        .resolve(TriggerGroupBuild)
        .execute({ groupKeys: [ctx.menu.menuId] });
    expect(triggered.isOk()).toBe(true);
    const input = ctx.tasks.triggered[ctx.tasks.triggered.length - 1].input as BuildGroupTaskInput;
    await runBuildTask(ctx.container, { input });
};

const lockOf = async (ctx: Context) => {
    const result = await ctx.container
        .resolve(GetMenuGroupSlugLockUseCase)
        .execute(ctx.menu.menuId);
    expect(result.isOk()).toBe(true);
    return result.value;
};

describe("GetMenuGroupSlugLockUseCase", () => {
    it("is unlocked for a new menu", async () => {
        const ctx = await setup();

        expect(await lockOf(ctx)).toBe(false);
    });

    it("locks after the first build and stays locked after an unpublish", async () => {
        const ctx = await setup();
        await publishLatest(ctx.container, ctx.menu.menuId);
        await build(ctx);

        expect(await lockOf(ctx)).toBe(true);

        const unpublished = await ctx.container.resolve(UnpublishMenuUseCase).execute({
            menuId: ctx.menu.menuId,
            token: await tokenOf(ctx.container, ctx.menu.menuId)
        });
        expect(unpublished.isOk()).toBe(true);
        await build(ctx);

        expect(await lockOf(ctx)).toBe(true);
    });

    it("fails without read permission", async () => {
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();

        const result = await container.resolve(GetMenuGroupSlugLockUseCase).execute("any");

        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});
