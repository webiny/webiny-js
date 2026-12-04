import { beforeEach, describe, expect, it } from "vitest";
import { createDecorator, Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import {
    NavigationNodeType,
    type NavigationResolvedSettings,
    type NavigationSettingsLevel
} from "@webiny/api-core/features/navigationMenus/index.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions.js";
import { ListPublishedCmsEntriesUseCase } from "~/api/features/ListPublishedCmsEntries/abstractions.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { forEachWithConcurrency } from "@webiny/utils";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { cmsListFields } from "~/api/domain/cmsListFields.js";
import { createEntry, publishSingletonEntry } from "./helpers/createEntry.js";
import { createModels } from "./helpers/createModels.js";
import type { TestModels } from "./helpers/createModels.js";
import { PRIVATE_TEST_MODEL_ID } from "./helpers/PrivateTestModel.js";
import { useHandler } from "./helpers/useHandler.js";

let systemListReads = 0;
let cmsListReads = 0;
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

class CountingListPublishedEntries implements ListPublishedEntriesUseCase.Interface {
    constructor(private readonly decoratee: ListPublishedEntriesUseCase.Interface) {}

    execute: ListPublishedEntriesUseCase.Interface["execute"] = (model, params) => {
        cmsListReads++;
        return this.decoratee.execute(model, params);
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

const CmsDecorator = createDecorator({
    abstraction: ListPublishedEntriesUseCase,
    decorator: CountingListPublishedEntries,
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
        language?: string
    ) => {
        return getNodeType().expand!(nodes, { language, settings: () => createSettings(inputs) });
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
        cmsListReads = 0;
        modelsReads = 0;
        failList = false;
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerDecorator(SystemDecorator);
                    container.registerDecorator(CmsDecorator);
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
        expect(nodeType.group).toBe("Headless CMS");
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

    it("should convert from a cmsModel node only", () => {
        const nodeType = getNodeType();

        expect(nodeType.convertFrom?.(createNode("n", { modelId: "article" }, "cmsModel"))).toEqual(
            { modelId: "article" }
        );
        expect(nodeType.convertFrom?.(createNode("n", { modelId: "article" }, "wbPage"))).toBe(
            null
        );
    });

    describe("describe", () => {
        it("should return the list fields and the max limit", async () => {
            const result = await getNodeType().describe!({ modelId: "article" });

            expect(result.maxLimit).toBe(100);
            expect(result.fields).toEqual(cmsListFields(models.article));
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
                    settings: () => createSettings()
                });
                const result = await expand([node]);

                expect(resolved).toEqual([{ nodeId: "n", live: false }]);
                expect(result).toEqual([{ nodeId: "n", nodes: [] }]);
            }
            expect(systemListReads).toBe(0);
            expect(cmsListReads).toBe(0);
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

            expect(result[0].error).toMatchObject({ code: "fieldRemoved", field: "gone" });
            expect(systemListReads).toBe(0);
        });

        it("should report stored data that no longer parses and stay live", async () => {
            const node = createNode("n", { modelId: "article", limit: 500 });

            const resolved = await getNodeType().resolve([node], {
                settings: () => createSettings()
            });
            const result = await expand([node]);

            expect(resolved).toEqual([{ nodeId: "n", live: true }]);
            expect(result[0].nodes).toEqual([]);
            expect(result[0].error).toMatchObject({ code: "operatorNotAllowed", field: "limit" });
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
        });

        it("should reject when the read fails", async () => {
            failList = true;

            await expect(expand([createNode("n", { modelId: "article" })])).rejects.toThrow("Down");
        });
    });

    describe("validate", () => {
        const limitedIdentity = { id: "limited", type: "admin", displayName: "Limited" };

        const getLimitedContext = (permissions: SecurityPermission[]) => {
            return useHandler({
                identity: limitedIdentity,
                permissions,
                legacyPlugins: [
                    (container: Container) => {
                        container.registerDecorator(SystemDecorator);
                        container.registerDecorator(CmsDecorator);
                    }
                ]
            }).handler();
        };

        const validateAs = async (
            permissions: SecurityPermission[],
            nodes: NavigationNodeType.Node[]
        ) => {
            const limitedContext = await getLimitedContext(permissions);
            return getNodeType(limitedContext).validate!(nodes);
        };

        const modelPermissions: SecurityPermission[] = [
            { name: "cms.contentModel", rwd: "r" },
            { name: "cms.contentModelGroup", rwd: "r" }
        ];

        const fullAccess: SecurityPermission[] = [
            ...modelPermissions,
            { name: "cms.contentEntry", rwd: "r" }
        ];

        it("should report a query issue with a data prefix", async () => {
            const issues = await validateAs(fullAccess, [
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

        it("should report a model without publishing", async () => {
            const issues = await validateAs(fullAccess, [
                createNode("n", { modelId: "draftOnly" })
            ]);

            expect(issues).toEqual([
                { nodeId: "n", path: "data.modelId", message: "This model cannot be used." }
            ]);
        });

        it("should report a model the caller cannot read", async () => {
            const issues = await validateAs(
                [
                    { name: "cms.contentModel", rwd: "r", models: ["product"] },
                    { name: "cms.contentModelGroup", rwd: "r" },
                    { name: "cms.contentEntry", rwd: "r" }
                ],
                [createNode("n", { modelId: "article" })]
            );

            expect(issues).toEqual([
                { nodeId: "n", path: "data.modelId", message: "This model cannot be used." }
            ]);
        });

        it("should report a list with entries the caller cannot read", async () => {
            await publishArticle("Others", "others");

            const issues = await validateAs(
                [...modelPermissions, { name: "cms.contentEntry", rwd: "r", own: true }],
                [createNode("n", { modelId: "article" })]
            );

            expect(issues).toEqual([
                {
                    nodeId: "n",
                    path: "data.modelId",
                    message: "This list includes entries you cannot read."
                }
            ]);
        });

        it("should report a caller without entry permission", async () => {
            await publishArticle("Others", "others");

            const issues = await validateAs(modelPermissions, [
                createNode("n", { modelId: "article" })
            ]);

            expect(issues).toEqual([
                {
                    nodeId: "n",
                    path: "data.modelId",
                    message: "This list includes entries you cannot read."
                }
            ]);
        });

        it("should accept a caller with full read access, one read each per node", async () => {
            await publishArticle("Others", "others");
            const limitedContext = await getLimitedContext(fullAccess);
            systemListReads = 0;
            cmsListReads = 0;

            const issues = await getNodeType(limitedContext).validate!([
                createNode("a", { modelId: "article" }),
                createNode("b", { modelId: "article", limit: 1 })
            ]);

            expect(issues).toEqual([]);
            expect(systemListReads).toBe(2);
            // One caller read per node, plus the one inside each system read.
            expect(cmsListReads).toBe(4);
        });
    });
});
