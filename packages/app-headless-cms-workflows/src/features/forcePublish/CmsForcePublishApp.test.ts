import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import { Container } from "@webiny/di";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import { ListModelsUseCase } from "@webiny/app-headless-cms/features/model/listModels/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { ForcePublishApp } from "@webiny/app-workflows/settings/apps/abstractions.js";
import { ListWorkflowModelsUseCase } from "@webiny/app-workflows/editor/useCases/listWorkflowModels/abstractions.js";
import { MODEL } from "~/testing/models.js";
import { CmsForcePublishTargetsPresenter } from "./abstractions.js";
import { CmsForcePublishFeature } from "./feature.js";

const MODELS: CmsModel[] = [
    { ...MODEL, modelId: "article", name: "Article" },
    { ...MODEL, modelId: "product", name: "Product" }
];

const createSetup = (warm: boolean) => {
    const cache = new ListCache<CmsModel>("modelId");
    if (warm) {
        cache.setItems(MODELS);
    }
    // Mirrors `ListModelsRepository`: the first call fills the cache, later calls serve it.
    const listModels = {
        execute: vi.fn(async () => {
            // The gateway answers asynchronously.
            await Promise.resolve();
            if (!cache.hasItems()) {
                cache.setItems(MODELS);
            }
            return Result.ok(cache.getItems());
        })
    };
    const listWorkflowModels = {
        execute: vi.fn<ListWorkflowModelsUseCase.Interface["execute"]>().mockResolvedValue(
            Result.ok({
                rows: [
                    { model: "cms.article", modelId: "article", name: "Article", workflow: null },
                    { model: "cms.product", modelId: "product", name: "Product", workflow: null }
                ],
                cursor: null,
                hasMoreItems: false
            })
        )
    };
    const container = new Container();
    container.registerInstance(ModelsCache, cache);
    container.registerInstance(ListModelsUseCase, listModels);
    container.registerInstance(ListWorkflowModelsUseCase, listWorkflowModels);
    CmsForcePublishFeature.register(container);
    return {
        app: container.resolve(ForcePublishApp),
        presenter: container.resolve(CmsForcePublishTargetsPresenter),
        listModels,
        listWorkflowModels
    };
};

const flush = async (): Promise<void> => {
    for (let i = 0; i < 5; i++) {
        await Promise.resolve();
    }
};

describe("CmsForcePublishApp", () => {
    it("describes the CMS app", () => {
        const { app } = createSetup(true);

        expect(app.id).toBe("cms");
        expect(app.label).toBe("Headless CMS");
    });

    it("cms: describes targets by model name, falling back to the id; ['*'] is 'All models'", () => {
        const { app, listModels } = createSetup(true);

        expect(app.describeTargets(["article", "product"])).toBe("Article, Product");
        expect(app.describeTargets(["article", "removed-model"])).toBe("Article, removed-model");
        expect(app.describeTargets(["*"])).toBe("All models");
        expect(listModels.execute).not.toHaveBeenCalled();
    });

    it("fills a cold models cache once, then describes by name", async () => {
        const { app, listModels } = createSetup(false);

        expect(app.describeTargets(["article", "product"])).toBe("article, product");
        expect(app.describeTargets(["article"])).toBe("article");
        await flush();

        expect(listModels.execute).toHaveBeenCalledTimes(1);
        expect(app.describeTargets(["article", "product"])).toBe("Article, Product");
    });

    it("does not fill the cache for 'All models'", () => {
        const { app, listModels } = createSetup(false);

        expect(app.describeTargets(["*"])).toBe("All models");
        expect(listModels.execute).not.toHaveBeenCalled();
    });

    it("cms: 'All models' writes ['*']; picking models writes their ids", async () => {
        const { presenter, listWorkflowModels } = createSetup(true);
        presenter.init([]);
        await flush();

        expect(presenter.vm.mode).toBe("pick");
        expect(presenter.vm.options.map(option => option.id)).toEqual(["article", "product"]);
        expect(listWorkflowModels.execute.mock.calls[0][0]).toMatchObject({
            app: "cms",
            hasWorkflow: null
        });

        expect(presenter.chooseAll()).toEqual(["*"]);
        expect(presenter.vm.mode).toBe("all");

        expect(presenter.choosePick()).toEqual([]);
        expect(presenter.vm.mode).toBe("pick");

        expect(presenter.pick(["article", "product"])).toEqual(["article", "product"]);
        expect(presenter.vm.selected.map(option => option.label)).toEqual(["Article", "Product"]);
    });

    it("reads an existing ['*'] as 'All models' and a model list as picked models", () => {
        const { presenter } = createSetup(true);

        presenter.init(["*"]);
        expect(presenter.vm.mode).toBe("all");
        expect(presenter.vm.values).toEqual([]);

        presenter.init(["article"]);
        expect(presenter.vm.mode).toBe("pick");
        expect(presenter.vm.values).toEqual(["article"]);
    });

    it("labels a picked model the cache does not know by its id", () => {
        const { presenter } = createSetup(true);

        presenter.pick(["removed-model"]);

        expect(presenter.vm.selected[0].label).toBe("removed-model");
    });
});
