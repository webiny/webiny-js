import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { ForcePublishApp } from "@webiny/app-workflows/settings/apps/abstractions.js";
import type { ListWorkflowModelsUseCase } from "@webiny/app-workflows/editor/useCases/listWorkflowModels/abstractions.js";
import { MODEL } from "~/testing/models.js";
import { CmsForcePublishApp } from "./CmsForcePublishApp.js";
import { CmsForcePublishTargetsPresenter } from "./CmsForcePublishTargetsPresenter.js";

const createCache = (): ListCache<CmsModel> => {
    const cache = new ListCache<CmsModel>("modelId");
    cache.setItems([
        { ...MODEL, modelId: "article", name: "Article" },
        { ...MODEL, modelId: "product", name: "Product" }
    ]);
    return cache;
};

const createApp = (cache: ModelsCache.Interface): ForcePublishApp.Interface => {
    const container = new Container();
    container.registerInstance(ModelsCache, cache);
    container.register(CmsForcePublishApp);
    return container.resolve(ForcePublishApp);
};

const createListModels = () => {
    const execute = vi.fn<ListWorkflowModelsUseCase.Interface["execute"]>().mockResolvedValue({
        rows: [
            { model: "cms.article", modelId: "article", name: "Article", workflow: null },
            { model: "cms.product", modelId: "product", name: "Product", workflow: null }
        ],
        cursor: null,
        hasMoreItems: false
    });
    return { execute };
};

describe("CmsForcePublishApp", () => {
    it("describes the CMS app", () => {
        const app = createApp(createCache());

        expect(app.id).toBe("cms");
        expect(app.label).toBe("Headless CMS");
    });

    it("cms: describes targets by model name, falling back to the id; ['*'] is 'All models'", () => {
        const app = createApp(createCache());

        expect(app.describeTargets(["article", "product"])).toBe("Article, Product");
        expect(app.describeTargets(["article", "removed-model"])).toBe("Article, removed-model");
        expect(app.describeTargets(["*"])).toBe("All models");
    });

    it("cms: 'All models' writes ['*']; picking models writes their ids", async () => {
        const listModels = createListModels();
        const presenter = new CmsForcePublishTargetsPresenter(listModels, createCache());
        presenter.init([]);
        await Promise.resolve();
        await Promise.resolve();

        expect(presenter.vm.mode).toBe("pick");
        expect(presenter.vm.options.map(option => option.id)).toEqual(["article", "product"]);
        expect(listModels.execute.mock.calls[0][0]).toMatchObject({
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
        const presenter = new CmsForcePublishTargetsPresenter(createListModels(), createCache());

        presenter.sync(["*"]);
        expect(presenter.vm.mode).toBe("all");
        expect(presenter.vm.values).toEqual([]);

        presenter.sync(["article"]);
        expect(presenter.vm.mode).toBe("pick");
        expect(presenter.vm.values).toEqual(["article"]);
    });

    it("labels a picked model the cache does not know by its id", () => {
        const presenter = new CmsForcePublishTargetsPresenter(createListModels(), createCache());

        presenter.pick(["removed-model"]);

        expect(presenter.vm.selected[0].label).toBe("removed-model");
    });
});
