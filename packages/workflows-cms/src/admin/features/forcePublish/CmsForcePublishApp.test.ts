// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import { Container } from "@webiny/di";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { ForcePublishApp } from "@webiny/workflows/admin/settings/apps/abstractions.js";
import { ListWorkflowModelsUseCase } from "@webiny/workflows/admin/editor/useCases/listWorkflowModels/abstractions.js";
import { MODEL } from "~/admin/testing/models.js";
import { CmsForcePublishTargetsPresenter } from "./abstractions.js";
import { CmsForcePublishFeature } from "./feature.js";

const MODELS: CmsModel[] = [
    { ...MODEL, modelId: "article", name: "Article" },
    { ...MODEL, modelId: "product", name: "Product" }
];

const createSetup = () => {
    const cache = new ListCache<CmsModel>("modelId");
    cache.setItems(MODELS);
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
    container.registerInstance(ListWorkflowModelsUseCase, listWorkflowModels);
    CmsForcePublishFeature.register(container);
    return {
        app: container.resolve(ForcePublishApp),
        presenter: container.resolve(CmsForcePublishTargetsPresenter),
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
        const { app } = createSetup();

        expect(app.id).toBe("cms");
        expect(app.label).toBe("CMS");
    });

    it("cms: 'All models' writes ['*']; picking models writes their ids", async () => {
        const { presenter, listWorkflowModels } = createSetup();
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

    it("loads the model list only in pick mode, once", async () => {
        const { presenter, listWorkflowModels } = createSetup();

        presenter.init(["*"]);
        await flush();
        expect(listWorkflowModels.execute).toHaveBeenCalledTimes(0);

        presenter.choosePick();
        await flush();
        expect(listWorkflowModels.execute).toHaveBeenCalledTimes(1);

        presenter.chooseAll();
        presenter.choosePick();
        await flush();
        expect(listWorkflowModels.execute).toHaveBeenCalledTimes(1);
    });

    it("reads an existing ['*'] as 'All models' and a model list as picked models", () => {
        const { presenter } = createSetup();

        presenter.init(["*"]);
        expect(presenter.vm.mode).toBe("all");
        expect(presenter.vm.values).toEqual([]);

        presenter.init(["article"]);
        expect(presenter.vm.mode).toBe("pick");
        expect(presenter.vm.values).toEqual(["article"]);
    });

    it("labels a picked model the cache does not know by its id", () => {
        const { presenter } = createSetup();

        presenter.pick(["removed-model"]);

        expect(presenter.vm.selected[0].label).toBe("removed-model");
    });
});
