import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Result } from "@webiny/feature/api";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { GetLatestEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/index.js";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { NavigationMenuWatchTrigger } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { NoopTaskService } from "~/testing/index.js";
import { runBuildTask } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { WatchRecordRepository } from "~/api/features/WatchRecords/abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

const link = (ref: string): NavigationMenuNode => ({
    id: `link-${ref}`,
    type: "testLink",
    title: ref,
    data: { url: `/${ref}`, ref },
    extensions: {},
    children: []
});

const setup = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
        }
    }).handle();
    const tasks = container.resolve(TaskService) as unknown as NoopTaskService;
    /** Creates, publishes and builds a menu; returns its group key. */
    const createBuilt = async (slug: string, tree: NavigationMenuNode[]) => {
        const created = await container
            .resolve(CreateMenuUseCase)
            .execute({ title: slug, slug, tree });
        const { menuId } = created.value!.menu;
        await publishLatest(container, menuId);
        const triggered = await container
            .resolve(TriggerGroupBuild)
            .execute({ groupKeys: [menuId] });
        expect(triggered.isOk()).toBe(true);
        const { input } = tasks.triggered.pop()!;
        await runBuildTask(container, { input: input as BuildGroupTaskInput });
        return menuId;
    };
    return {
        container,
        createBuilt,
        trigger: container.resolve(NavigationMenuWatchTrigger),
        tasks
    };
};

const groupsOf = (tasks: NoopTaskService): string[] =>
    tasks.triggered
        .map(t => t.input as BuildGroupTaskInput)
        .map(input => input.groupKey)
        .sort();

describe("NavigationMenuWatchTrigger", () => {
    it("triggers each group that watches one of the ids, once", async () => {
        const { createBuilt, trigger, tasks } = await setup();
        const first = await createBuilt("first", [link("1"), link("2")]);
        const second = await createBuilt("second", [link("2")]);
        await createBuilt("third", [link("3")]);

        await trigger.execute(["testLink:1", "testLink:2", "testLink:unwatched"]);

        expect(groupsOf(tasks)).toEqual([first, second].sort());
    });

    it("reads by key only", async () => {
        const { container, trigger, tasks } = await setup();
        const getByIds = vi.spyOn(container.resolve(GetLatestEntriesByIdsRepository), "execute");
        const list = vi.spyOn(container.resolve(ListEntriesRepository), "execute");

        await trigger.execute([]);
        expect(getByIds).not.toHaveBeenCalled();

        await trigger.execute(["testLink:unwatched"]);
        expect(getByIds).toHaveBeenCalledTimes(1);
        expect(list).not.toHaveBeenCalled();
        expect(tasks.triggered).toEqual([]);
    });

    it("never rejects when storage fails", async () => {
        const { container, trigger, tasks } = await setup();
        const watchRecords = container.resolve(WatchRecordRepository);
        const error = NavigationMenuPersistenceError.from(new Error("boom"));
        const failure = Result.fail(error);
        vi.spyOn(watchRecords, "listGroupKeys").mockResolvedValue(failure);

        await expect(trigger.execute(["testLink:1"])).resolves.toBeUndefined();
        expect(watchRecords.listGroupKeys).toHaveBeenCalledTimes(1);
        expect(tasks.triggered).toEqual([]);
    });
});
