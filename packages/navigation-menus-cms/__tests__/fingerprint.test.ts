import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createDecorator } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { UpdateModelUseCase } from "@webiny/api-headless-cms/features/contentModel/UpdateModel/index.js";
import { createModels } from "./helpers/createModels.js";
import { useHandler } from "./helpers/useHandler.js";

let modelReads = 0;

class CountingListModels implements ListModelsUseCase.Interface {
    constructor(private readonly decoratee: ListModelsUseCase.Interface) {}

    execute: ListModelsUseCase.Interface["execute"] = params => {
        modelReads++;
        return this.decoratee.execute(params);
    };
}

const ModelsDecorator = createDecorator({
    abstraction: ListModelsUseCase,
    decorator: CountingListModels,
    dependencies: []
});

const createNode = (
    id: string,
    type: string,
    data: Record<string, unknown>
): NavigationNodeType.Node => ({ id, type, data, extensions: {}, children: [] });

describe("CMS model fingerprint", () => {
    let context: ApiCoreContext;
    let models: Record<string, CmsModel>;

    const getNodeType = (type: string) => {
        const nodeType = context.container
            .resolveAll(NavigationNodeType)
            .find(item => item.type === type);
        if (!nodeType?.fingerprint) {
            throw new Error(`${type} has no fingerprint.`);
        }
        return nodeType;
    };

    const fingerprint = (type: string, nodes: NavigationNodeType.Node[]) => {
        return getNodeType(type).fingerprint!(nodes);
    };

    const articleNodes = [createNode("n1", "cmsEntry", { modelId: "article", entryId: "e1" })];

    const updateArticle = async (input: Partial<UpdateModelUseCase.Input>) => {
        const article = models.article;
        const result = await context.container.resolve(UpdateModelUseCase).execute("article", {
            fields: article.fields,
            layout: article.layout,
            ...input
        });
        if (result.isFail()) {
            throw result.error;
        }
        models.article = result.value;
    };

    beforeEach(async () => {
        modelReads = 0;
        context = await useHandler({
            legacyPlugins: [
                (container: Container) => {
                    container.registerDecorator(ModelsDecorator);
                }
            ]
        }).handler();
        models = await createModels(context.container);
    });

    it("should give the same parts across calls", async () => {
        const first = await fingerprint("cmsEntry", articleNodes);
        const second = await fingerprint("cmsEntry", articleNodes);

        expect(Object.keys(first)).toEqual(["model:article"]);
        expect(first["model:article"]).toMatch(/^[0-9a-f]{16}$/);
        expect(second).toEqual(first);
    });

    it("should change when the title field changes", async () => {
        const before = await fingerprint("cmsEntry", articleNodes);
        await updateArticle({ titleFieldId: "slug" });
        const after = await fingerprint("cmsEntry", articleNodes);

        expect(after["model:article"]).not.toEqual(before["model:article"]);
    });

    it("should change when a field is added", async () => {
        const before = await fingerprint("cmsEntry", articleNodes);
        const article = models.article;
        const base = article.fields.find(field => field.fieldId === "summary")!;
        await updateArticle({
            fields: [
                ...article.fields,
                { ...base, id: "subtitle", fieldId: "subtitle", label: "Subtitle" }
            ],
            layout: [...article.layout, ["subtitle"]]
        });
        const after = await fingerprint("cmsEntry", articleNodes);

        expect(after["model:article"]).not.toEqual(before["model:article"]);
    });

    it("should change to missing when the model stops publishing", async () => {
        const before = await fingerprint("cmsEntry", articleNodes);
        await updateArticle({ tags: ["$publishing:false"] });
        const after = await fingerprint("cmsEntry", articleNodes);

        expect(before["model:article"]).not.toEqual("missing");
        expect(after).toEqual({ "model:article": "missing" });
    });

    it("should list only the models the nodes use, once each", async () => {
        const parts = await fingerprint("cmsEntry", [
            createNode("n1", "cmsEntry", { modelId: "article", entryId: "e1" }),
            createNode("n2", "cmsEntry", { modelId: "article", entryId: "e2" }),
            createNode("n3", "cmsEntry", { modelId: "product", entryId: "e3" })
        ]);

        expect(Object.keys(parts).sort()).toEqual(["model:article", "model:product"]);
    });

    it("should mark a missing, private or non-eligible model as missing", async () => {
        const parts = await fingerprint("cmsModel", [
            createNode("n1", "cmsModel", { modelId: "doesNotExist" }),
            createNode("n2", "cmsModel", { modelId: "draftOnly" }),
            createNode("n3", "cmsModel", { modelId: "navigationMenu" })
        ]);

        expect(parts).toEqual({
            "model:doesNotExist": "missing",
            "model:draftOnly": "missing",
            "model:navigationMenu": "missing"
        });
    });

    it("should read the models once for many nodes", async () => {
        modelReads = 0;
        await fingerprint("cmsEntry", [
            createNode("n1", "cmsEntry", { modelId: "article", entryId: "e1" }),
            createNode("n2", "cmsEntry", { modelId: "product", entryId: "e2" }),
            createNode("n3", "cmsEntry", { modelId: "article", entryId: "e3" })
        ]);

        expect(modelReads).toBe(1);
    });

    it("should use the raw model id of a cmsEntryList node and skip corrupt data", async () => {
        const parts = await fingerprint("cmsEntryList", [
            createNode("n1", "cmsEntryList", { modelId: "article", limit: "not-a-number" }),
            createNode("n2", "cmsEntryList", { limit: 5 })
        ]);

        expect(Object.keys(parts)).toEqual(["model:article"]);
    });

    it("should contribute nothing, and read nothing, for corrupt cmsEntry and cmsModel data", async () => {
        modelReads = 0;
        const entryParts = await fingerprint("cmsEntry", [
            createNode("n1", "cmsEntry", { modelId: "article" })
        ]);
        const modelParts = await fingerprint("cmsModel", [
            createNode("n2", "cmsModel", { modelId: 5 })
        ]);

        expect(entryParts).toEqual({});
        expect(modelParts).toEqual({});
        expect(modelReads).toBe(0);
    });
});
