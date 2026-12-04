import { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { CmsModel } from "~/types.js";
import { ListModelsUseCase } from "~/features/model/listModels/abstractions.js";
import { DeleteModelUseCase } from "~/features/model/deleteModel/abstractions.js";
import { CancelDeleteModelUseCase } from "~/features/model/cancelDeleteModel/abstractions.js";
import { ExportModelsUseCase } from "~/features/model/exportModels/abstractions.js";
import { ModelsCache } from "~/features/model/abstractions.js";
import { ContentModelsPresenter as Abstraction } from "./abstractions.js";
import { ContentModelsDataSource } from "./ContentModelsDataSource.js";

class ContentModelsPresenterImpl implements Abstraction.Interface {
    constructor(
        private listPresenter: ListPresenter.Interface<CmsModel>,
        private listModelsUseCase: ListModelsUseCase.Interface,
        private deleteModelUseCase: DeleteModelUseCase.Interface,
        private cancelDeleteModelUseCase: CancelDeleteModelUseCase.Interface,
        private exportModelsUseCase: ExportModelsUseCase.Interface,
        private cache: ModelsCache.Interface
    ) {}

    get list(): ListPresenter.Interface<CmsModel> {
        return this.listPresenter;
    }

    init(): void {
        const dataSource = new ContentModelsDataSource(this.listModelsUseCase, this.cache);

        this.listPresenter.init({
            dataSource,
            initialSort: { field: "savedOn", direction: "DESC" },
            limit: 1000,
            itemLabel: { singular: "model", plural: "models" },
            assistant: {
                view: () => "Content models in Headless CMS",
                rowTitle: model => model.name,
                rowId: model => model.modelId
            }
        });
    }

    dispose(): void {
        this.listPresenter.dispose();
    }

    /*
     * The presenter's interface rejects on failure (the delete dialog shows the error, including a
     * backend extension's refusal such as `Workflows/Model/BoundToWorkflow`), so a failed `Result`
     * is thrown.
     */
    async deleteModel(modelId: string, confirmation: string) {
        const result = await this.deleteModelUseCase.execute(modelId, confirmation);
        if (result.isFail()) {
            throw result.error;
        }
        return result.value;
    }

    async cancelDelete(modelId: string) {
        const result = await this.cancelDeleteModelUseCase.execute(modelId);
        if (result.isFail()) {
            throw result.error;
        }
    }

    /**
     * Resolves `null` when the API's export can't be read, and rejects on any other failure.
     */
    async exportModels(modelIds?: string[]): Promise<Abstraction.ExportModelResponse | null> {
        const result = await this.exportModelsUseCase.execute(modelIds);
        if (result.isFail()) {
            if (result.error.is("Cms/Model/ExportInvalid")) {
                return null;
            }
            throw result.error;
        }
        return result.value;
    }
}

export const ContentModelsPresenter = Abstraction.createImplementation({
    implementation: ContentModelsPresenterImpl,
    dependencies: [
        ListPresenter,
        ListModelsUseCase,
        DeleteModelUseCase,
        CancelDeleteModelUseCase,
        ExportModelsUseCase,
        ModelsCache
    ]
});
