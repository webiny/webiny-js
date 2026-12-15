import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { NavigationMenuWatchTrigger } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { NoopTaskService } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";

const link = (id: string, ref: string): NavigationMenuNode => ({
    id,
    type: "testLink",
    title: id,
    data: { url: `/${id}`, ref },
    extensions: {},
    children: []
});

const setup = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
        }
    }).handle();
    const create = async (slug: string, tree: NavigationMenuNode[]) => {
        const created = await container
            .resolve(CreateMenuUseCase)
            .execute({ title: slug, slug, tree });
        expect(created.isOk()).toBe(true);
        return created.value!.menu;
    };
    return {
        container,
        create,
        trigger: container.resolve(NavigationMenuWatchTrigger),
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

const groupsOf = (tasks: NoopTaskService): string[] =>
    tasks.triggered
        .map(t => t.input as BuildGroupTaskInput)
        .map(input => input.groupKey)
        .sort();

describe("NavigationMenuWatchTrigger", () => {
    it("triggers the groups of menus watching an id, by tree or by sync state", async () => {
        const { container, create, trigger, tasks } = await setup();
        const first = await create("first", [link("link-one", "1")]);
        const second = await create("second", []);
        await create("third", [link("link-three", "3")]);
        const saved = await container
            .resolve(SyncStateRepository)
            .update(second.menuId, { systemWatchIds: ["testItem:9"] });
        expect(saved.isOk()).toBe(true);

        await trigger.execute(["testLink:1", "testItem:9"]);

        expect(groupsOf(tasks)).toEqual([first.menuId, second.menuId].sort());
    });

    it("triggers a group once when a menu matches through both sources", async () => {
        const { container, create, trigger, tasks } = await setup();
        const menu = await create("both", [link("link-one", "1")]);
        await container
            .resolve(SyncStateRepository)
            .update(menu.menuId, { systemWatchIds: ["testItem:9"] });

        await trigger.execute(["testLink:1", "testItem:9"]);

        expect(groupsOf(tasks)).toEqual([menu.menuId]);
    });

    it("triggers nothing for an id no menu watches", async () => {
        const { create, trigger, tasks } = await setup();
        await create("first", [link("link-one", "1")]);

        await trigger.execute(["testLink:10"]);

        expect(tasks.triggered).toHaveLength(0);
    });

    it("makes no storage call for an empty list", async () => {
        const { container, trigger, tasks } = await setup();
        const records = container.resolve(MenuSettingsRecordRepository);
        const syncStates = container.resolve(SyncStateRepository);
        const spies = [
            vi.spyOn(records, "listByWatchIds"),
            vi.spyOn(records, "getMany"),
            vi.spyOn(syncStates, "listByWatchIds")
        ];

        await trigger.execute([]);

        for (const spy of spies) {
            expect(spy).not.toHaveBeenCalled();
        }
        expect(tasks.triggered).toHaveLength(0);
    });

    it("never rejects when storage fails", async () => {
        const { container, trigger, tasks } = await setup();
        vi.spyOn(container.resolve(SyncStateRepository), "listByWatchIds").mockRejectedValue(
            new Error("boom")
        );

        await expect(trigger.execute(["testLink:1"])).resolves.toBeUndefined();
        expect(tasks.triggered).toHaveLength(0);
    });
});
