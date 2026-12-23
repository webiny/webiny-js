import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationResolvedSettings } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationSettingsLevel } from "@webiny/navigation-menus/api/contracts/index.js";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { MoveEntryToBinUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { UnpublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions/index.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { EntryPersistenceError } from "@webiny/api-headless-cms/domain/contentEntry/errors.js";
import { createEntry } from "./helpers/createEntry.js";
import { createModels } from "./helpers/createModels.js";
import type { TestModels } from "./helpers/createModels.js";
import { PRIVATE_TEST_MODEL_ID } from "./helpers/PrivateTestModel.js";
import { useHandler } from "./helpers/useHandler.js";

let entryReads = 0;
let modelReads = 0;
let navigationModelReads = 0;
let failEntries = false;
let failModels = false;
const readModelIds: string[] = [];

class CountingGetPublishedEntriesByIds implements GetPublishedEntriesByIdsUseCase.Interface {
    constructor(private readonly decoratee: GetPublishedEntriesByIdsUseCase.Interface) {}

    async execute<T extends CmsEntryValues>(model: CmsModel, ids: string[]) {
        entryReads++;
        readModelIds.push(model.modelId);
        if (failEntries) {
            return Result.fail(new EntryPersistenceError(new Error("Storage down")));
        }
        return this.decoratee.execute<T>(model, ids);
    }
}

class CountingListModels implements ListModelsUseCase.Interface {
    constructor(private readonly decoratee: ListModelsUseCase.Interface) {}

    execute: ListModelsUseCase.Interface["execute"] = params => {
        modelReads++;
        return this.decoratee.execute(params);
    };
}

class FailingListNavigationModels implements ListNavigationModelsUseCase.Interface {
    constructor(private readonly decoratee: ListNavigationModelsUseCase.Interface) {}

    execute: ListNavigationModelsUseCase.Interface["execute"] = () => {
        navigationModelReads++;
        if (failModels) {
            return Promise.resolve(
                Result.fail(new CmsNavigationEntriesError(new Error("Models down")))
            );
        }
        return this.decoratee.execute();
    };
}

const FailingModelsDecorator = createDecorator({
    abstraction: ListNavigationModelsUseCase,
    decorator: FailingListNavigationModels,
    dependencies: []
});

const EntriesDecorator = createDecorator({
    abstraction: GetPublishedEntriesByIdsUseCase,
    decorator: CountingGetPublishedEntriesByIds,
    dependencies: []
});

const ModelsDecorator = createDecorator({
    abstraction: ListModelsUseCase,
    decorator: CountingListModels,
    dependencies: []
});

interface SettingsLevelInput {
    level: NavigationSettingsLevel;
    values: Record<string, unknown>;
}

const createSettings = (inputs: SettingsLevelInput[] = []): NavigationResolvedSettings => ({
    levels: inputs,
    value: key => inputs.find(input => Object.hasOwn(input.values, key))?.values[key],
    source: key => inputs.find(input => Object.hasOwn(input.values, key))?.level
});

const globalLevel = (values: Record<string, unknown>): SettingsLevelInput => ({
    level: "global",
    values
});

const createNode = (id: string, modelId: string, entryId: string): NavigationNodeType.Node => ({
    id,
    type: "cmsEntry",
    data: { modelId, entryId },
    extensions: {},
    children: []
});

describe("cmsEntry node type", () => {
    let context: ApiCoreContext;
    let models: TestModels;

    const getNodeType = () => {
        const nodeType = context.container
            .resolveAll(NavigationNodeType)
            .find(item => item.type === "cmsEntry");
        if (!nodeType) {
            throw new Error("cmsEntry node type is not registered.");
        }
        return nodeType;
    };

    const resolve = (
        nodes: NavigationNodeType.Node[],
        inputs: SettingsLevelInput[] = [],
        language?: string
    ) => {
        return getNodeType().resolve(nodes, {
            language,
            settings: () => createSettings(inputs),
            once: (_key, read) => read()
        });
    };

    const publishArticle = (title: string, slug: string) => {
        return createEntry(context.container, {
            model: models.article,
            values: { title, slug },
            publish: true
        });
    };

    beforeEach(async () => {
        entryReads = 0;
        modelReads = 0;
        failEntries = false;
        failModels = false;
        readModelIds.length = 0;
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerDecorator(EntriesDecorator);
                    container.registerDecorator(ModelsDecorator);
                    container.registerDecorator(FailingModelsDecorator);
                }
            ]
        }).handler();
        models = await createModels(context.container);
    });

    it("should describe itself", () => {
        const nodeType = getNodeType();
        const node = createNode("n", "article", "a");

        expect(nodeType.label).toBe("CMS entry");
        expect(nodeType.group).toBe("CMS");
        expect(nodeType.languageAware).toBe(false);
        expect(nodeType.expands).toBe(false);
        expect(nodeType.linkless).toBeFalsy();
        expect(nodeType.titleRequired(node)).toBe(false);
        expect(nodeType.allowsChildren(node)).toBe(true);
        expect(nodeType.overridableSettings).toEqual([
            { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }
        ]);
    });

    it("should validate data strictly", () => {
        const { dataSchema } = getNodeType();

        expect(dataSchema.safeParse({ modelId: "article", entryId: "a" }).success).toBe(true);
        expect(dataSchema.safeParse({ modelId: "article", entryId: "abc#0001" }).success).toBe(
            false
        );
        expect(dataSchema.safeParse({ modelId: "", entryId: "a" }).success).toBe(false);
        expect(dataSchema.safeParse({ modelId: "article" }).success).toBe(false);
        expect(dataSchema.safeParse({ modelId: "article", entryId: "a", x: 1 }).success).toBe(
            false
        );
    });

    it("should give one plain message for a missing or empty model", () => {
        const { dataSchema } = getNodeType();
        const inputs = [{ entryId: "a" }, { modelId: "", entryId: "a" }];

        for (const input of inputs) {
            const result = dataSchema.safeParse(input);

            expect(result.success).toBe(false);
            expect(result.error!.issues.map(issue => [issue.path, issue.message])).toEqual([
                [["modelId"], "Choose a model."]
            ]);
        }
    });

    it("should give one plain message for a missing or empty entry", () => {
        const { dataSchema } = getNodeType();
        const inputs = [{ modelId: "article" }, { modelId: "article", entryId: "" }];

        for (const input of inputs) {
            const result = dataSchema.safeParse(input);

            expect(result.success).toBe(false);
            expect(result.error!.issues.map(issue => [issue.path, issue.message])).toEqual([
                [["entryId"], "Choose an entry."]
            ]);
        }
    });

    it("should return entry and model definition watch ids", () => {
        expect(getNodeType().watchIds(createNode("n", "article", "a"))).toEqual([
            "cms:entry:a",
            "cms:modelDef:article"
        ]);
    });

    it("should watch nothing for corrupt data", () => {
        const node: NavigationNodeType.Node = {
            ...createNode("n", "article", "a"),
            data: { modelId: "article", entryId: 5 }
        };

        expect(getNodeType().watchIds(node)).toEqual([]);
    });

    it("should map data to a language unchanged", async () => {
        const node = createNode("n", "article", "a");

        const mapped = await getNodeType().mapToLanguage?.([node], "de");

        expect(mapped).toEqual([{ nodeId: "n", data: node.data }]);
    });

    it("should resolve title and url with a global per-model template", async () => {
        const entry = await publishArticle("Hello", "hello");

        const result = await resolve(
            [createNode("n", "article", entry.entryId)],
            [globalLevel({ "cms.models.article.entryUrlTemplate": "/articles/{entry.entryId}" })]
        );

        expect(result).toEqual([
            { nodeId: "n", title: "Hello", url: `/articles/${entry.entryId}`, live: true }
        ]);
    });

    it("should let a node override win", async () => {
        const entry = await publishArticle("Hello", "hello");

        const result = await resolve(
            [createNode("n", "article", entry.entryId)],
            [
                { level: "node", values: { "cms.entryUrlTemplate": "/x/{entry.entryId}" } },
                globalLevel({ "cms.models.article.entryUrlTemplate": "/articles/{entry.entryId}" })
            ]
        );

        expect(result[0].url).toBe(`/x/${entry.entryId}`);
    });

    it("should be live without a url when there is no template", async () => {
        const entry = await publishArticle("Hello", "hello");

        const result = await resolve([createNode("n", "article", entry.entryId)]);

        expect(result).toEqual([{ nodeId: "n", title: "Hello", live: true }]);
    });

    it("should use the entry id as the title when the title is empty", async () => {
        const entry = await publishArticle("", "empty-title");

        const result = await resolve([createNode("n", "article", entry.entryId)]);

        expect(result[0].title).toBe(entry.entryId);
    });

    it("should use the menu language in the url", async () => {
        const entry = await publishArticle("Hello", "hello");

        const result = await resolve(
            [createNode("n", "article", entry.entryId)],
            [globalLevel({ "cms.entryUrlTemplate": "/{language}/{entry.values.slug}" })],
            "de"
        );

        expect(result[0].url).toBe("/de/hello");
    });

    it("should give no url for an unlisted entry value", async () => {
        const entry = await publishArticle("Hello", "hello");

        const result = await resolve(
            [createNode("n", "article", entry.entryId)],
            [globalLevel({ "cms.entryUrlTemplate": "/{entry.values.price}" })]
        );

        expect(result).toEqual([{ nodeId: "n", title: "Hello", live: true }]);
    });

    it("should not make binned and unpublished entries live", async () => {
        const binned = await publishArticle("Binned", "binned");
        const unpublished = await publishArticle("Unpublished", "unpublished");
        const bin = await context.container
            .resolve(MoveEntryToBinUseCase)
            .execute(models.article, binned.id);
        if (bin.isFail()) {
            throw bin.error;
        }
        const unpublish = await context.container
            .resolve(UnpublishEntryUseCase)
            .execute(models.article, unpublished.id);
        if (unpublish.isFail()) {
            throw unpublish.error;
        }

        const result = await resolve([
            createNode("a", "article", binned.entryId),
            createNode("b", "article", unpublished.entryId)
        ]);

        expect(result).toEqual([
            { nodeId: "a", live: false },
            { nodeId: "b", live: false }
        ]);
    });

    it("should not read private, system or other-model nodes", async () => {
        const privateModel = await context.container
            .resolve(GetModelUseCase)
            .execute(PRIVATE_TEST_MODEL_ID);
        if (privateModel.isFail()) {
            throw privateModel.error;
        }
        const privateEntry = await createEntry(context.container, {
            model: privateModel.value,
            values: {},
            publish: true
        });
        const product = await createEntry(context.container, {
            model: models.product,
            values: { name: "Shoe", slug: "shoe" },
            publish: true
        });

        const result = await resolve([
            createNode("a", PRIVATE_TEST_MODEL_ID, privateEntry.entryId),
            createNode("b", "article", product.entryId),
            createNode("c", "navigationMenu", "x")
        ]);

        expect(result).toEqual([
            { nodeId: "a", live: false },
            { nodeId: "b", live: false },
            { nodeId: "c", live: false }
        ]);
        expect(readModelIds).not.toContain(PRIVATE_TEST_MODEL_ID);
        expect(readModelIds).not.toContain("navigationMenu");
    });

    it("should read models once and entries once per model", async () => {
        const first = await publishArticle("One", "one");
        const second = await publishArticle("Two", "two");
        const product = await createEntry(context.container, {
            model: models.product,
            values: { name: "Shoe", slug: "shoe" },
            publish: true
        });
        modelReads = 0;
        entryReads = 0;

        const result = await resolve([
            createNode("a", "article", first.entryId),
            createNode("b", "article", second.entryId),
            createNode("c", "product", product.entryId)
        ]);

        expect(result.map(item => item.live)).toEqual([true, true, true]);
        expect(modelReads).toBe(1);
        expect(entryReads).toBe(2);
    });

    it("should not be live for corrupt data", async () => {
        const node: NavigationNodeType.Node = {
            ...createNode("n", "article", "a"),
            data: { modelId: "article", entryId: 5 }
        };

        const result = await resolve([node]);

        expect(result).toEqual([{ nodeId: "n", live: false }]);
        expect(entryReads).toBe(0);
    });

    it("should reject when an entry read fails", async () => {
        const entry = await publishArticle("Hello", "hello");
        failEntries = true;

        await expect(resolve([createNode("n", "article", entry.entryId)])).rejects.toThrow(
            "Storage down"
        );
    });

    it("should reject when the models read fails", async () => {
        failModels = true;

        await expect(resolve([createNode("n", "article", "a")])).rejects.toThrow("Models down");
    });

    it("should give no url for a stored template that fails the save-time schema", async () => {
        const entry = await publishArticle("Hello", "hello");

        const result = await resolve(
            [createNode("n", "article", entry.entryId)],
            [{ level: "node", values: { "cms.entryUrlTemplate": "//host/{entry.id}" } }]
        );

        expect(result).toEqual([{ nodeId: "n", title: "Hello", live: true }]);
    });

    describe("validate", () => {
        const emptyPermissions: SecurityPermission[] = [];
        const noPermissions = { permissions: emptyPermissions };

        const validateAs = async (
            permissions: SecurityPermission[],
            nodes: NavigationNodeType.Node[]
        ) => {
            const limitedContext = await useHandler({
                identity: { id: "limited", type: "admin", displayName: "Limited" },
                permissions,
                legacyPlugins: [
                    (container: Container) => {
                        container.registerDecorator(FailingModelsDecorator);
                    }
                ]
            }).handler();
            const nodeType = limitedContext.container
                .resolveAll(NavigationNodeType)
                .find(item => item.type === "cmsEntry");
            navigationModelReads = 0;
            return nodeType?.validate?.(nodes);
        };

        it("should accept a node for an identity without any CMS permissions", async () => {
            const issues = await validateAs(noPermissions.permissions, [
                createNode("a", "article", "missing-entry")
            ]);

            expect(issues).toEqual([]);
        });

        it("should report a model that is not eligible", async () => {
            const issues = await validateAs(noPermissions.permissions, [
                createNode("a", "draftOnly", "x"),
                createNode("b", PRIVATE_TEST_MODEL_ID, "y"),
                createNode("c", "article", "z")
            ]);

            expect(issues).toEqual([
                { nodeId: "a", path: "data.modelId", message: "This model cannot be used." },
                { nodeId: "b", path: "data.modelId", message: "This model cannot be used." }
            ]);
        });

        it("should read the eligible models once per call", async () => {
            const nodes = [
                createNode("a", "article", "x"),
                createNode("b", "product", "y"),
                createNode("c", "article", "z")
            ];
            const limitedContext = await useHandler({
                legacyPlugins: [
                    (container: Container) => {
                        container.registerDecorator(FailingModelsDecorator);
                    }
                ]
            }).handler();
            const nodeType = limitedContext.container
                .resolveAll(NavigationNodeType)
                .find(item => item.type === "cmsEntry");
            navigationModelReads = 0;

            await nodeType?.validate?.(nodes);

            expect(navigationModelReads).toBe(1);
        });
    });
});
