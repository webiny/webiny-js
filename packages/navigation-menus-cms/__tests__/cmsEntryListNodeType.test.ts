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
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions/index.js";
import { ListPublishedCmsEntriesUseCase } from "~/api/features/ListPublishedCmsEntries/abstractions/index.js";
import { SharedReads } from "@webiny/navigation-menus/api/domain/SharedReads.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { forEachWithConcurrency } from "@webiny/utils";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CmsListFields } from "~/api/domain/CmsListFields.js";
import { createEntry } from "./helpers/createEntry.js";
import { publishSingletonEntry } from "./helpers/createEntry.js";
import { createModels } from "./helpers/createModels.js";
import type { TestModels } from "./helpers/createModels.js";
import { PRIVATE_TEST_MODEL_ID } from "./helpers/PrivateTestModel.js";
import { useHandler } from "./helpers/useHandler.js";

let systemListReads = 0;
let modelsReads = 0;
let failList = false;

class CountingListPublishedCmsEntries implements ListPublishedCmsEntriesUseCase.Interface {
    constructor(private readonly decoratee: ListPublishedCmsEntriesUseCase.Interface) {}

    execute: ListPublishedCmsEntriesUseCase.Interface["execute"] = input => {
        systemListReads++;
        if (failList) {
            return Promise.resolve(Result.fail(new CmsNavigationEntriesError(new Error("Down"))));
        }
        return this.decoratee.execute(input);
    };
}

class CountingListNavigationModels implements ListNavigationModelsUseCase.Interface {
    constructor(private readonly decoratee: ListNavigationModelsUseCase.Interface) {}

    execute: ListNavigationModelsUseCase.Interface["execute"] = () => {
        modelsReads++;
        return this.decoratee.execute();
    };
}

const SystemDecorator = createDecorator({
    abstraction: ListPublishedCmsEntriesUseCase,
    decorator: CountingListPublishedCmsEntries,
    dependencies: []
});

const ModelsDecorator = createDecorator({
    abstraction: ListNavigationModelsUseCase,
    decorator: CountingListNavigationModels,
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

const createNode = (
    id: string,
    data: Record<string, unknown>,
    type = "cmsEntryList"
): NavigationNodeType.Node => ({ id, type, data, extensions: {}, children: [] });

const wait = () => new Promise(resolve => setTimeout(resolve, 5));

describe("cmsEntryList node type", () => {
    let context: ApiCoreContext;
    let models: TestModels;

    const getNodeType = (ctx: ApiCoreContext = context) => {
        const nodeType = ctx.container
            .resolveAll(NavigationNodeType)
            .find(item => item.type === "cmsEntryList");
        if (!nodeType || !nodeType.expand || !nodeType.describe || !nodeType.validate) {
            throw new Error("cmsEntryList node type is not registered.");
        }
        return nodeType;
    };

    const expand = (
        nodes: NavigationNodeType.Node[],
        inputs: SettingsLevelInput[] = [],
        language?: string,
        reads?: SharedReads
    ) => {
        return getNodeType().expand!(nodes, {
            language,
            settings: () => createSettings(inputs),
            once: (key, read) => (reads ? reads.once(key, read) : read())
        });
    };

    const publishArticle = async (title: string, slug: string | undefined = undefined) => {
        const entry = await createEntry(context.container, {
            model: models.article,
            values: slug === undefined ? { title } : { title, slug },
            publish: true
        });
        await wait();
        return entry;
    };

    beforeEach(async () => {
        systemListReads = 0;
        modelsReads = 0;
        failList = false;
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerDecorator(SystemDecorator);
                    container.registerDecorator(ModelsDecorator);
                }
            ]
        }).handler();
        models = await createModels(context.container);
    });

    it("should describe itself", () => {
        const nodeType = getNodeType();
        const node = createNode("n", { modelId: "article" });

        expect(nodeType.label).toBe("CMS entry list");
        expect(nodeType.group).toBe("CMS");
        expect(nodeType.languageAware).toBe(false);
        expect(nodeType.expands).toBe(true);
        expect(nodeType.linkless).toBeFalsy();
        expect(nodeType.allowsChildren(node)).toBe(false);
        expect(nodeType.titleRequired(node)).toBe(true);
        expect(nodeType.titleRequired({ ...node, expandPlacement: "children" })).toBe(true);
        expect(nodeType.titleRequired({ ...node, expandPlacement: "inline" })).toBe(false);
        expect(nodeType.overridableSettings).toEqual([
            { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }
        ]);
    });

    it("should return model watch ids and none for corrupt data", () => {
        const nodeType = getNodeType();

        expect(nodeType.watchIds(createNode("n", { modelId: "article" }))).toEqual([
            "cms:modelDef:article",
            "cms:model:article"
        ]);
        expect(nodeType.watchIds(createNode("n", { modelId: "article", limit: 500 }))).toEqual([]);
    });

    it("should map data to a language unchanged", async () => {
        const node = createNode("n", { modelId: "article" });

        const mapped = await getNodeType().mapToLanguage?.([node], "de");

        expect(mapped).toEqual([{ nodeId: "n", data: node.data }]);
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

    describe("describe", () => {
        it("should return the list fields and the max limit", async () => {
            const result = await getNodeType().describe!({ modelId: "article" });

            expect(result.maxLimit).toBe(100);
            expect(result.fields).toEqual(CmsListFields.from(models.article).toList());
        });

        it.each([
            ["a private model", { modelId: PRIVATE_TEST_MODEL_ID }],
            ["a missing model", { modelId: "missing" }],
            ["no model id", {}]
        ])("should throw not found for %s", async (_, input) => {
            await expect(getNodeType().describe!(input)).rejects.toMatchObject({
                code: "NavigationMenusCms/Model/NotFound"
            });
        });

        it("should throw the CMS error for a caller without model access", async () => {
            const limited = await useHandler({
                identity: { id: "limited", type: "admin", displayName: "Limited" },
                permissions: [
                    { name: "cms.contentModel", rwd: "r", models: ["product"] },
                    { name: "cms.contentModelGroup", rwd: "r" }
                ]
            }).handler();

            await expect(
                getNodeType(limited).describe!({ modelId: "article" })
            ).rejects.toMatchObject({ code: "Cms/Model/NotAuthorized" });
        });
    });

    describe("expand", () => {
        it("should list published entries newest first, capped by the limit", async () => {
            await publishArticle("One", "one");
            await publishArticle("Two", "two");
            await publishArticle("Three", "three");

            const result = await expand(
                [createNode("n", { modelId: "article", limit: 2 })],
                [
                    {
                        level: "global",
                        values: { "cms.models.article.entryUrlTemplate": "/a/{entry.values.slug}" }
                    }
                ]
            );

            expect(result).toEqual([
                {
                    nodeId: "n",
                    totalCount: 3,
                    nodes: [
                        {
                            key: expect.any(String),
                            type: "cmsEntry",
                            title: "Three",
                            url: "/a/three",
                            watchIds: []
                        },
                        {
                            key: expect.any(String),
                            type: "cmsEntry",
                            title: "Two",
                            url: "/a/two",
                            watchIds: []
                        }
                    ]
                }
            ]);
        });

        it("should default the limit to 10", async () => {
            const indexes = Array.from({ length: 12 }, (_, index) => index);
            await forEachWithConcurrency(indexes, 3, async index => {
                await createEntry(context.container, {
                    model: models.article,
                    values: { title: `A${index}`, slug: `a-${index}` },
                    publish: true
                });
            });

            const result = await expand([createNode("n", { modelId: "article" })]);

            expect(result[0].nodes).toHaveLength(10);
        });

        it("should let a node override template win and skip urls without a slug", async () => {
            await publishArticle("With", "with");
            await publishArticle("Without");

            const result = await expand(
                [createNode("n", { modelId: "article" })],
                [
                    { level: "node", values: { "cms.entryUrlTemplate": "/x/{entry.values.slug}" } },
                    {
                        level: "global",
                        values: { "cms.models.article.entryUrlTemplate": "/a/{entry.values.slug}" }
                    }
                ]
            );

            expect(result[0].nodes.map(node => [node.title, node.url])).toEqual([
                ["Without", undefined],
                ["With", "/x/with"]
            ]);
            expect(result[0].nodes[0]).not.toHaveProperty("url");
        });

        it("should give nodes without url for a template with an unlisted value", async () => {
            await publishArticle("One", "one");

            const result = await expand(
                [createNode("n", { modelId: "article" })],
                [{ level: "global", values: { "cms.entryUrlTemplate": "/{entry.values.summary}" } }]
            );

            expect(result[0].nodes).toHaveLength(1);
            expect(result[0].nodes[0]).not.toHaveProperty("url");
        });

        it("should expand non-eligible models to nothing without a list read", async () => {
            const privateModel = await context.container
                .resolve(GetModelUseCase)
                .execute(PRIVATE_TEST_MODEL_ID);
            if (privateModel.isFail()) {
                throw privateModel.error;
            }
            await createEntry(context.container, {
                model: privateModel.value,
                values: { title: "Secret" },
                publish: true
            });
            await publishSingletonEntry(context.container, models.siteConfig);
            systemListReads = 0;

            for (const modelId of [PRIVATE_TEST_MODEL_ID, "siteConfig", "draftOnly", "missing"]) {
                const node = createNode("n", { modelId });
                const resolved = await getNodeType().resolve([node], {
                    settings: () => createSettings(),
                    once: (_key, read) => read()
                });
                const result = await expand([node]);

                expect(resolved).toEqual([{ nodeId: "n", live: false }]);
                expect(result).toEqual([{ nodeId: "n", nodes: [] }]);
            }
            expect(systemListReads).toBe(0);
        });

        it("should report a stored system key without reading", async () => {
            await publishArticle("One", "one");

            const result = await expand([
                createNode("n", { modelId: "article", where: { OR: [{ published: false }] } })
            ]);

            expect(result).toEqual([
                {
                    nodeId: "n",
                    nodes: [],
                    error: expect.objectContaining({ code: "fieldRemoved", field: "published" })
                }
            ]);
            expect(systemListReads).toBe(0);
        });

        it("should report a removed field", async () => {
            const result = await expand([
                createNode("n", { modelId: "article", where: { gone_gte: 1 } })
            ]);

            expect(result[0].error).toMatchObject({
                code: "fieldRemoved",
                field: "gone",
                area: "conditions"
            });
            expect(systemListReads).toBe(0);
        });

        it("should report stored data that no longer parses and stay live", async () => {
            const node = createNode("n", { modelId: "article", limit: 500 });

            const resolved = await getNodeType().resolve([node], {
                settings: () => createSettings(),
                once: (_key, read) => read()
            });
            const result = await expand([node]);

            expect(resolved).toEqual([{ nodeId: "n", live: true }]);
            expect(result[0].nodes).toEqual([]);
            expect(result[0].error).toMatchObject({
                code: "operatorNotAllowed",
                field: "limit",
                area: "limit"
            });
            expect(result[0]).not.toHaveProperty("totalCount");
            expect(systemListReads).toBe(0);
        });

        it("should read the models once and the list once per node", async () => {
            await publishArticle("One", "one");

            const result = await expand([
                createNode("a", { modelId: "article" }),
                createNode("b", { modelId: "article", limit: 1 })
            ]);

            expect(result.map(item => item.nodes.length)).toEqual([1, 1]);
            expect(modelsReads).toBe(1);
            expect(systemListReads).toBe(2);

            const reads = new SharedReads();
            const inputs: SettingsLevelInput[] = [
                {
                    level: "global",
                    values: { "cms.entryUrlTemplate": "/{language}/{entry.values.slug}" }
                }
            ];
            const list = [createNode("a", { modelId: "article" })];
            const german = await expand(list, inputs, "de", reads);
            const french = await expand(list, inputs, "fr", reads);

            expect(systemListReads).toBe(3);
            expect(german[0].nodes[0].url).toBe("/de/one");
            expect(french[0].nodes[0].url).toBe("/fr/one");
        });

        it("should reject when the read fails", async () => {
            failList = true;

            await expect(expand([createNode("n", { modelId: "article" })])).rejects.toThrow("Down");
        });
    });

    describe("validate", () => {
        const validateAs = async (
            permissions: SecurityPermission[],
            nodes: NavigationNodeType.Node[]
        ) => {
            const limitedContext = await useHandler({
                identity: { id: "limited", type: "admin", displayName: "Limited" },
                permissions
            }).handler();
            return getNodeType(limitedContext).validate!(nodes);
        };

        it("should report a query issue with a data prefix", async () => {
            const issues = await getNodeType().validate!([
                createNode("n", { modelId: "article", where: { OR: [{ wbyDeleted: true }] } })
            ]);

            expect(issues).toEqual([
                {
                    nodeId: "n",
                    path: "data.where.OR.0.wbyDeleted",
                    message: expect.any(String)
                }
            ]);
        });

        it("should accept an identity without any CMS permissions", async () => {
            const issues = await validateAs([], [createNode("n", { modelId: "article" })]);

            expect(issues).toEqual([]);
        });

        it("should still check the query for an identity without any CMS permissions", async () => {
            const issues = await validateAs(
                [],
                [createNode("n", { modelId: "article", where: { OR: [{ wbyDeleted: true }] } })]
            );

            expect(issues).toEqual([
                {
                    nodeId: "n",
                    path: "data.where.OR.0.wbyDeleted",
                    message: expect.any(String)
                }
            ]);
        });

        it("should report a model that is not eligible", async () => {
            const issues = await getNodeType().validate!([
                createNode("a", { modelId: "draftOnly" }),
                createNode("b", { modelId: PRIVATE_TEST_MODEL_ID })
            ]);

            expect(issues).toEqual([
                { nodeId: "a", path: "data.modelId", message: "This model cannot be used." },
                { nodeId: "b", path: "data.modelId", message: "This model cannot be used." }
            ]);
        });

        it("should read the eligible models once per call", async () => {
            modelsReads = 0;

            await getNodeType().validate!([
                createNode("a", { modelId: "article" }),
                createNode("b", { modelId: "product" })
            ]);

            expect(modelsReads).toBe(1);
        });
    });
});
