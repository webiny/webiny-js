import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationResolvedSettings } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationSettingsLevel } from "@webiny/navigation-menus/api/contracts/index.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions/index.js";
import { createModels } from "./helpers/createModels.js";
import { PRIVATE_TEST_MODEL_ID } from "./helpers/PrivateTestModel.js";
import { useHandler } from "./helpers/useHandler.js";

let modelReads = 0;
let navigationModelReads = 0;

class CountingListModels implements ListModelsUseCase.Interface {
    constructor(private readonly decoratee: ListModelsUseCase.Interface) {}

    execute: ListModelsUseCase.Interface["execute"] = params => {
        modelReads++;
        return this.decoratee.execute(params);
    };
}

class CountingListNavigationModels implements ListNavigationModelsUseCase.Interface {
    constructor(private readonly decoratee: ListNavigationModelsUseCase.Interface) {}

    execute: ListNavigationModelsUseCase.Interface["execute"] = () => {
        navigationModelReads++;
        return this.decoratee.execute();
    };
}

const NavigationModelsDecorator = createDecorator({
    abstraction: ListNavigationModelsUseCase,
    decorator: CountingListNavigationModels,
    dependencies: []
});

const ModelsDecorator = createDecorator({
    abstraction: ListModelsUseCase,
    decorator: CountingListModels,
    dependencies: []
});

interface DescribedModel {
    modelId: string;
    name: string;
}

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

const createNode = (id: string, modelId: string): NavigationNodeType.Node => ({
    id,
    type: "cmsModel",
    data: { modelId },
    extensions: {},
    children: []
});

const productOnly: SecurityPermission[] = [
    { name: "cms.contentModel", rwd: "r", models: ["product"] },
    { name: "cms.contentModelGroup", rwd: "r" }
];

describe("cmsModel node type", () => {
    let context: ApiCoreContext;

    const findNodeType = (source: ApiCoreContext) => {
        return source.container
            .resolveAll(NavigationNodeType)
            .find(item => item.type === "cmsModel");
    };

    const getNodeType = () => {
        const nodeType = findNodeType(context);
        if (!nodeType) {
            throw new Error("cmsModel node type is not registered.");
        }
        return nodeType;
    };

    const resolve = (
        nodes: NavigationNodeType.Node[],
        inputs: SettingsLevelInput[] = [],
        language?: string
    ) => {
        return getNodeType().resolve(nodes, { language, settings: () => createSettings(inputs) });
    };

    beforeEach(async () => {
        modelReads = 0;
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerDecorator(ModelsDecorator);
                    container.registerDecorator(NavigationModelsDecorator);
                }
            ]
        }).handler();
        await createModels(context.container);
    });

    it("should describe itself", () => {
        const nodeType = getNodeType();
        const node = createNode("n", "article");

        expect(nodeType.label).toBe("CMS model");
        expect(nodeType.group).toBe("CMS");
        expect(nodeType.languageAware).toBe(false);
        expect(nodeType.expands).toBe(false);
        expect(nodeType.linkless).toBeFalsy();
        expect(nodeType.titleRequired(node)).toBe(false);
        expect(nodeType.allowsChildren(node)).toBe(true);
        expect(nodeType.overridableSettings).toEqual([
            { overrideKey: "modelUrlTemplate", settingKey: "cms.modelUrlTemplate" }
        ]);
    });

    it("should validate data strictly", () => {
        const { dataSchema } = getNodeType();

        expect(dataSchema.safeParse({ modelId: "article" }).success).toBe(true);
        expect(dataSchema.safeParse({ modelId: "" }).success).toBe(false);
        expect(dataSchema.safeParse({}).success).toBe(false);
        expect(dataSchema.safeParse({ modelId: "article", x: 1 }).success).toBe(false);
    });

    it("should give one plain message for a missing or empty model", () => {
        const { dataSchema } = getNodeType();
        const inputs = [{}, { modelId: "" }];

        for (const input of inputs) {
            const result = dataSchema.safeParse(input);

            expect(result.success).toBe(false);
            expect(result.error!.issues.map(issue => [issue.path, issue.message])).toEqual([
                [["modelId"], "Choose a model."]
            ]);
        }
    });

    it("should return the model definition watch id", () => {
        expect(getNodeType().watchIds(createNode("n", "article"))).toEqual([
            "cms:modelDef:article"
        ]);
    });

    it("should watch nothing for corrupt data", () => {
        const node: NavigationNodeType.Node = {
            ...createNode("n", "article"),
            data: { modelId: 5 }
        };

        expect(getNodeType().watchIds(node)).toEqual([]);
    });

    it("should map data to a language unchanged", async () => {
        const node = createNode("n", "article");

        const mapped = await getNodeType().mapToLanguage?.([node], "de");

        expect(mapped).toEqual([{ nodeId: "n", data: node.data }]);
    });

    it("should resolve the model name and url with the menu language", async () => {
        const result = await resolve(
            [createNode("n", "article")],
            [globalLevel({ "cms.modelUrlTemplate": "/{language}/{modelId}" })],
            "de"
        );

        expect(result).toEqual([{ nodeId: "n", title: "Article", url: "/de/article", live: true }]);
    });

    it("should be live without a url when the menu has no language", async () => {
        const result = await resolve(
            [createNode("n", "article")],
            [globalLevel({ "cms.modelUrlTemplate": "/{language}/{modelId}" })]
        );

        expect(result).toEqual([{ nodeId: "n", title: "Article", live: true }]);
    });

    it("should let a per-model template beat the default on the same level", async () => {
        const result = await resolve(
            [createNode("n", "article")],
            [
                globalLevel({
                    "cms.modelUrlTemplate": "/default/{modelId}",
                    "cms.models.article.modelUrlTemplate": "/special/{modelId}"
                })
            ]
        );

        expect(result[0].url).toBe("/special/article");
    });

    it("should let a node override win", async () => {
        const result = await resolve(
            [createNode("n", "article")],
            [
                { level: "node", values: { "cms.modelUrlTemplate": "/node/{modelId}" } },
                globalLevel({ "cms.models.article.modelUrlTemplate": "/special/{modelId}" })
            ]
        );

        expect(result[0].url).toBe("/node/article");
    });

    it("should give no url for a stored template that fails the save-time schema", async () => {
        const result = await resolve(
            [createNode("n", "article")],
            [{ level: "node", values: { "cms.modelUrlTemplate": "//host/{modelId}" } }]
        );

        expect(result).toEqual([{ nodeId: "n", title: "Article", live: true }]);
    });

    it("should not be live for non-eligible models", async () => {
        const result = await resolve([
            createNode("a", "draftOnly"),
            createNode("b", "siteConfig"),
            createNode("c", PRIVATE_TEST_MODEL_ID)
        ]);

        expect(result).toEqual([
            { nodeId: "a", live: false },
            { nodeId: "b", live: false },
            { nodeId: "c", live: false }
        ]);
    });

    it("should read models once for many nodes", async () => {
        modelReads = 0;

        const result = await resolve([createNode("a", "article"), createNode("b", "product")]);

        expect(result.map(item => item.live)).toEqual([true, true]);
        expect(modelReads).toBe(1);
    });

    it("should not be live for corrupt data", async () => {
        const node: NavigationNodeType.Node = {
            ...createNode("n", "article"),
            data: { modelId: 5 }
        };
        modelReads = 0;

        const result = await resolve([node]);

        expect(result).toEqual([{ nodeId: "n", live: false }]);
        expect(modelReads).toBe(0);
    });

    it("should convert from a cmsEntryList node", () => {
        const nodeType = getNodeType();
        const list: NavigationNodeType.Node = {
            id: "l",
            type: "cmsEntryList",
            data: { modelId: "article", limit: 5 },
            extensions: {},
            children: []
        };

        expect(nodeType.convertFrom?.(list)).toEqual({ modelId: "article" });
        expect(nodeType.convertFrom?.(createNode("n", "article"))).toBeNull();
        expect(nodeType.convertFrom?.({ ...list, data: { modelId: 5 } })).toBeNull();
    });

    describe("caller identity", () => {
        const nodeTypeFor = async (permissions: SecurityPermission[]) => {
            const limitedContext = await useHandler({ permissions }).handler();
            const nodeType = findNodeType(limitedContext);
            if (!nodeType) {
                throw new Error("cmsModel node type is not registered.");
            }
            return nodeType;
        };

        it("should describe the eligible models", async () => {
            const result = await getNodeType().describe?.({});

            expect(result).toEqual({
                models: expect.arrayContaining([
                    { modelId: "article", name: "Article" },
                    { modelId: "product", name: "Product" }
                ])
            });
            const models = result?.models as DescribedModel[];
            const modelIds = models.map(model => model.modelId);
            expect(modelIds).not.toContain("draftOnly");
            expect(modelIds).not.toContain("siteConfig");
            expect(modelIds).not.toContain(PRIVATE_TEST_MODEL_ID);
        });

        it("should list only the models the caller can read", async () => {
            const nodeType = await nodeTypeFor(productOnly);

            const result = await nodeType.describe?.({});

            expect(result).toEqual({ models: [{ modelId: "product", name: "Product" }] });
        });

        it("should reject describe for a caller without permissions", async () => {
            const nodeType = await nodeTypeFor([]);

            await expect(nodeType.describe?.({})).rejects.toMatchObject({
                code: "Cms/Model/NotAuthorized"
            });
        });

        it("should accept eligible models for an identity without any CMS permissions", async () => {
            const nodeType = await nodeTypeFor([]);

            const issues = await nodeType.validate?.([createNode("a", "article")]);

            expect(issues).toEqual([]);
        });

        it("should report a model that is not eligible", async () => {
            const issues = await getNodeType().validate?.([
                createNode("a", "draftOnly"),
                createNode("b", PRIVATE_TEST_MODEL_ID),
                createNode("c", "article")
            ]);

            expect(issues).toEqual([
                { nodeId: "a", path: "data.modelId", message: "This model cannot be used." },
                { nodeId: "b", path: "data.modelId", message: "This model cannot be used." }
            ]);
        });

        it("should read the eligible models once per validate call", async () => {
            navigationModelReads = 0;

            await getNodeType().validate?.([
                createNode("a", "article"),
                createNode("b", "product")
            ]);

            expect(navigationModelReads).toBe(1);
        });
    });
});
