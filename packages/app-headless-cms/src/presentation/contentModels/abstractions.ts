import { createAbstraction } from "@webiny/feature/admin";
import type { IListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { CmsGroup } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { DeleteModelUseCase } from "~/features/model/deleteModel/abstractions.js";

export interface IContentModelsPresenterExportModelsResponse {
    groups: CmsGroup[];
    models: CmsModel[];
}

export interface IContentModelsPresenter {
    readonly list: IListPresenter<CmsModel>;
    init(): void;
    /** Stops telling the assistant about the models list. */
    dispose(): void;
    /**
     * Passes the delete use case's `Result` through, so the dialog shows the use case's error
     * (including a backend extension's refusal such as `Workflows/Model/BoundToWorkflow`) as it is.
     */
    deleteModel(modelId: string, confirmation: string): DeleteModelUseCase.Return;
    cancelDelete(modelId: string): Promise<void>;
    exportModels(modelIds?: string[]): Promise<IContentModelsPresenterExportModelsResponse | null>;
}

export const ContentModelsPresenter = createAbstraction<IContentModelsPresenter>(
    "CmsContentModels/Presenter"
);

export namespace ContentModelsPresenter {
    export type Interface = IContentModelsPresenter;
    export type ExportModelResponse = IContentModelsPresenterExportModelsResponse;
}
