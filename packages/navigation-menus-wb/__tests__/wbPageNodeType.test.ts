import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import { GetPublishedEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { EntryPersistenceError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import { CreatePageUseCase } from "@webiny/api-website-builder/features/pages/CreatePage/index.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { TrashPageUseCase } from "@webiny/api-website-builder/features/pages/TrashPage/index.js";
import { useHandler } from "./helpers/useHandler.js";

let storageCalls = 0;
let failStorage = false;

class CountingGetPublishedEntriesByIds implements GetPublishedEntriesByIdsRepository.Interface {
    constructor(private readonly decoratee: GetPublishedEntriesByIdsRepository.Interface) {}

    execute: GetPublishedEntriesByIdsRepository.Interface["execute"] = (model, ids) => {
        storageCalls++;
        if (failStorage) {
            return Promise.resolve(
                Result.fail(new EntryPersistenceError(new Error("Storage down")))
            );
        }
        return this.decoratee.execute(model, ids);
    };
}

const CountingDecorator = createDecorator({
    abstraction: GetPublishedEntriesByIdsRepository,
    decorator: CountingGetPublishedEntriesByIds,
    dependencies: []
});

const nodeContext: NavigationNodeType.Context = {
    settings: () => ({ levels: [], value: () => undefined, source: () => undefined }),
    once: (_key, read) => read()
};

const createNode = (
    id: string,
    entryId: string,
    rootEntryId = entryId
): NavigationNodeType.Node => ({
    id,
    type: "wbPage",
    data: { entryId, rootEntryId },
    extensions: {},
    children: []
});

describe("wbPage node type", () => {
    let context: ApiCoreContext;

    const getNodeType = () => {
        const nodeType = context.container
            .resolveAll(NavigationNodeType)
            .find(item => item.type === "wbPage");
        if (!nodeType) {
            throw new Error("wbPage node type is not registered.");
        }
        return nodeType;
    };

    const createPage = async (title: string, path: string) => {
        const result = await context.container.resolve(CreatePageUseCase).execute({
            properties: { title, path },
            metadata: {},
            bindings: {},
            elements: [],
            location: { folderId: "root" }
        });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    };

    const publish = async (id: string) => {
        const result = await context.container.resolve(PublishPageUseCase).execute({ id });
        if (result.isFail()) {
            throw result.error;
        }
    };

    beforeEach(async () => {
        storageCalls = 0;
        failStorage = false;
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => container.registerDecorator(CountingDecorator)
            ]
        }).handler();
    });

    it("should describe itself", () => {
        const nodeType = getNodeType();

        expect(nodeType.label).toBe("Website page");
        expect(nodeType.group).toBe("Website Builder");
        expect(nodeType.languageAware).toBe(true);
        expect(nodeType.expands).toBe(false);
        expect(nodeType.titleRequired(createNode("n", "a"))).toBe(false);
        expect(nodeType.allowsChildren(createNode("n", "a"))).toBe(true);
    });

    it("should validate data strictly", () => {
        const { dataSchema } = getNodeType();

        expect(dataSchema.safeParse({ entryId: "a", rootEntryId: "a" }).success).toBe(true);
        expect(dataSchema.safeParse({ entryId: "a" }).success).toBe(false);
        expect(dataSchema.safeParse({ entryId: "", rootEntryId: "a" }).success).toBe(false);
        expect(dataSchema.safeParse({ entryId: "a", rootEntryId: "a", x: 1 }).success).toBe(false);
    });

    it("should give one plain message for a missing or empty page", () => {
        const { dataSchema } = getNodeType();
        const inputs = [{ rootEntryId: "a" }, { entryId: "", rootEntryId: "a" }];

        for (const input of inputs) {
            const result = dataSchema.safeParse(input);

            expect(result.success).toBe(false);
            expect(result.error!.issues.map(issue => [issue.path, issue.message])).toEqual([
                [["entryId"], "Choose a page."]
            ]);
        }
    });

    it("should return one watch id for a root page", () => {
        expect(getNodeType().watchIds(createNode("n", "a"))).toEqual(["wbPage:a"]);
    });

    it("should return entry and root watch ids for a translation", () => {
        expect(getNodeType().watchIds(createNode("n", "b", "a"))).toEqual(["wbPage:b", "wbPage:a"]);
    });

    it("should return no watch ids for corrupt stored data", () => {
        const node: NavigationNodeType.Node = { ...createNode("n", "a"), data: { entryId: 1 } };

        expect(getNodeType().watchIds(node)).toEqual([]);
    });

    it("should resolve corrupt stored data as not live", async () => {
        const node: NavigationNodeType.Node = { ...createNode("n1", "a"), data: { entryId: 1 } };

        const result = await getNodeType().resolve(
            [node, createNode("n2", "missing")],
            nodeContext
        );

        expect(result).toEqual([
            { nodeId: "n1", live: false },
            { nodeId: "n2", live: false }
        ]);
    });

    it("should resolve title and path of a published page", async () => {
        const page = await createPage("Page A", "/page-a");
        await publish(page.id);

        const result = await getNodeType().resolve([createNode("n1", page.entryId)], nodeContext);

        expect(result).toEqual([{ nodeId: "n1", title: "Page A", url: "/page-a", live: true }]);
    });

    it("should resolve trashed and unpublished pages as not live", async () => {
        const trashed = await createPage("Trashed", "/trashed");
        await publish(trashed.id);
        const trash = await context.container.resolve(TrashPageUseCase).execute({
            id: trashed.id
        });
        if (trash.isFail()) {
            throw trash.error;
        }
        const draft = await createPage("Draft", "/draft");

        const result = await getNodeType().resolve(
            [createNode("n1", trashed.entryId), createNode("n2", draft.entryId)],
            nodeContext
        );

        expect(result).toEqual([
            { nodeId: "n1", live: false },
            { nodeId: "n2", live: false }
        ]);
    });

    it("should make one storage call for three nodes", async () => {
        const a = await createPage("A", "/a");
        const b = await createPage("B", "/b");
        await publish(a.id);
        await publish(b.id);
        storageCalls = 0;

        await getNodeType().resolve(
            [createNode("n1", a.entryId), createNode("n2", b.entryId), createNode("n3", "missing")],
            nodeContext
        );

        expect(storageCalls).toBe(1);
    });

    it("should reject when the storage read fails", async () => {
        const page = await createPage("A", "/a");
        await publish(page.id);
        failStorage = true;

        await expect(
            getNodeType().resolve([createNode("n1", page.entryId)], nodeContext)
        ).rejects.toThrow("Storage down");
    });
});
