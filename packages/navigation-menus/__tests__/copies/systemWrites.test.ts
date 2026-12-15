import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { z } from "zod";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { getLatestEntry } from "~tests/helpers/menus.js";
import { groupNode } from "~tests/helpers/menus.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { NoopTaskService } from "~/testing/index.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { WriteMenuBySystemUseCase } from "~/api/features/WriteMenuBySystem/abstractions.js";
import { SystemPublishMenuUseCase } from "~/api/features/SystemPublishMenu/abstractions.js";
import { NavigationMenuAfterPublishEventHandler } from "~/api/features/PublishMenu/abstractions/index.js";
import type { NavigationMenuAfterPublishPayload } from "~/api/features/PublishMenu/abstractions/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";

class ListNodeType implements NavigationNodeType.Interface {
    public readonly type = "testList";
    public readonly label = "List";
    public readonly languageAware = false;
    public readonly expands = true;
    public readonly dataSchema = z.object({}).strict();
    public titleRequired() {
        return false;
    }
    public allowsChildren() {
        return true;
    }
    public watchIds() {
        return [];
    }
    public async resolve(nodes: NavigationMenuNode[]) {
        return nodes.map(n => ({ nodeId: n.id, live: true }));
    }
}
const ListType = NavigationNodeType.createImplementation({
    implementation: ListNodeType,
    dependencies: []
});

const publishedEvents: NavigationMenuAfterPublishPayload[] = [];

class RecordingAfterPublishHandler implements NavigationMenuAfterPublishEventHandler.Interface {
    async handle(event: NavigationMenuAfterPublishEventHandler.Event) {
        publishedEvents.push(event.payload);
    }
}
const AfterPublishHandler = NavigationMenuAfterPublishEventHandler.createImplementation({
    implementation: RecordingAfterPublishHandler,
    dependencies: []
});

const setup = async () => {
    publishedEvents.length = 0;
    const { container } = await useHandler({
        register: c => {
            c.register(ListType);
            c.register(AfterPublishHandler);
        }
    }).handle();
    const root = (
        await container.resolve(CreateMenuUseCase).execute({
            title: "Main",
            slug: "main",
            language: "en",
            tree: [groupNode("node-aaaaaa")]
        })
    ).value!.menu;
    return {
        container: container as Container,
        root,
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

const listNode = (id: string): NavigationMenuNode => ({
    id,
    type: "testList",
    title: id,
    data: {},
    extensions: {},
    children: []
});

const baseOf = (menu: NavigationMenu) => ({ revisionId: menu.id, savedOn: menu.savedOn });

describe("WriteMenuBySystemUseCase", () => {
    it("writes into an unlocked draft, keeps the version and sets the stamp", async () => {
        const { container, root } = await setup();
        const tree = [groupNode("node-bbbbbb")];
        const result = await container.resolve(WriteMenuBySystemUseCase).execute({
            menuId: root.menuId,
            systemStamp: "stamp-1",
            content: { tree, base: baseOf(root) }
        });
        expect(result.isOk()).toBe(true);
        const menu = result.value!;
        expect(menu.version).toBe(1);
        expect(menu.systemStamp).toBe("stamp-1");
        expect(menu.tree.map(node => node.id)).toEqual(["node-bbbbbb"]);
    });

    it("creates version 2 from a published latest", async () => {
        const { container, root } = await setup();
        await publishLatest(container, root.menuId);
        const { latest } = await getLatestEntry(container, root.menuId);
        const result = await container.resolve(WriteMenuBySystemUseCase).execute({
            menuId: root.menuId,
            systemStamp: "stamp-2",
            content: {
                tree: [groupNode("node-cccccc")],
                base: { revisionId: latest.id, savedOn: latest.savedOn }
            }
        });
        expect(result.isOk()).toBe(true);
        expect(result.value!.version).toBe(2);
        expect(result.value!.systemStamp).toBe("stamp-2");
        expect(result.value!.tree.map(node => node.id)).toEqual(["node-cccccc"]);
    });

    it("fails with NavigationMenus/Menu/Changed when the base is older than the latest", async () => {
        const { container, root } = await setup();
        const stale = baseOf(root);
        const updated = await container.resolve(UpdateMenuUseCase).execute({
            menuId: root.menuId,
            token: await tokenOf(container, root.menuId),
            title: "Renamed"
        });
        expect(updated.isOk()).toBe(true);
        const result = await container.resolve(WriteMenuBySystemUseCase).execute({
            menuId: root.menuId,
            systemStamp: "stamp-3",
            content: { tree: [groupNode("node-dddddd")], base: stale }
        });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/Changed");
        const { latest } = await getLatestEntry(container, root.menuId);
        expect(latest.values.title).toBe("Renamed");
        expect(latest.values.systemStamp ?? null).toBe(null);
    });

    it("adopt (no content) writes only the stamp", async () => {
        const { container, root } = await setup();
        const result = await container
            .resolve(WriteMenuBySystemUseCase)
            .execute({ menuId: root.menuId, systemStamp: "stamp-4" });
        expect(result.isOk()).toBe(true);
        expect(result.value!.systemStamp).toBe("stamp-4");
        expect(result.value!.tree.map(node => node.id)).toEqual(["node-aaaaaa"]);
    });

    it("adopt on a published latest creates a new revision with the stamp and the same tree", async () => {
        const { container, root } = await setup();
        await publishLatest(container, root.menuId);
        const result = await container
            .resolve(WriteMenuBySystemUseCase)
            .execute({ menuId: root.menuId, systemStamp: "stamp-9" });
        expect(result.isOk()).toBe(true);
        expect(result.value!.version).toBe(2);
        expect(result.value!.systemStamp).toBe("stamp-9");
        expect(result.value!.tree.map(node => node.id)).toEqual(["node-aaaaaa"]);
    });

    it("a later editor save keeps the stamp", async () => {
        const { container, root } = await setup();
        await container
            .resolve(WriteMenuBySystemUseCase)
            .execute({ menuId: root.menuId, systemStamp: "stamp-5" });
        const saved = await container.resolve(UpdateMenuUseCase).execute({
            menuId: root.menuId,
            token: await tokenOf(container, root.menuId),
            title: "Edited"
        });
        expect(saved.isOk()).toBe(true);
        expect(saved.value!.menu.title).toBe("Edited");
        expect(saved.value!.menu.systemStamp).toBe("stamp-5");
    });

    it("accepts 25 list nodes at depth 12 in system mode", async () => {
        const { container, root } = await setup();
        let chain: NavigationMenuNode = groupNode("node-deep12");
        for (let depth = 11; depth >= 1; depth--) {
            chain = groupNode(`node-deep${String(depth).padStart(2, "0")}`, [chain]);
        }
        const siblings = Array.from({ length: 25 }, (_, index) =>
            listNode(`node-list${String(index).padStart(2, "0")}`)
        );
        const result = await container.resolve(WriteMenuBySystemUseCase).execute({
            menuId: root.menuId,
            systemStamp: "stamp-6",
            content: { tree: [chain, ...siblings], base: baseOf(root) }
        });
        expect(result.isOk()).toBe(true);
    });

    it("rejects a duplicate node id and writes nothing", async () => {
        const { container, root } = await setup();
        const result = await container.resolve(WriteMenuBySystemUseCase).execute({
            menuId: root.menuId,
            systemStamp: "stamp-7",
            content: {
                tree: [groupNode("node-eeeeee"), groupNode("node-eeeeee")],
                base: baseOf(root)
            }
        });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const { latest } = await getLatestEntry(container, root.menuId);
        expect(latest.values.systemStamp ?? null).toBe(null);
    });

    it("is not stopped by missing permissions", async () => {
        const { container: admin, root } = await setup();
        const { container } = await useHandler({
            permissions: []
        }).handle();
        const written = await container
            .resolve(WriteMenuBySystemUseCase)
            .execute({ menuId: root.menuId, systemStamp: "stamp-8" });
        expect(written.isOk()).toBe(true);
        const { latest } = await getLatestEntry(admin, root.menuId);
        const published = await container.resolve(SystemPublishMenuUseCase).execute(latest.id);
        expect(published.isOk()).toBe(true);
        expect(published.value!.status).toBe("published");
    });

    it("system publish triggers no build", async () => {
        const { container, root, tasks } = await setup();
        const before = tasks.triggered.length;
        const { latest } = await getLatestEntry(container, root.menuId);
        const published = await container.resolve(SystemPublishMenuUseCase).execute(latest.id);
        expect(published.isOk()).toBe(true);
        expect(tasks.triggered.length).toBe(before);
        expect(publishedEvents.length).toBe(1);
        expect(publishedEvents[0].origin).toBe("system");
        expect(publishedEvents[0].isRollback).toBe(false);
    });
});
