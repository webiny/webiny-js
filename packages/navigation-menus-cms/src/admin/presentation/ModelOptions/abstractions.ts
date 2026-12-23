import { createAbstraction } from "@webiny/feature/admin";
import type { SelectOptionDto } from "@webiny/admin-ui";
import type { ModelOption } from "~/admin/domain/ModelOption.js";

export interface ModelOptionsVm {
    loading: boolean;
    models: ModelOption[];
    error: string | null;
    options: SelectOptionDto[];
    /*
     * `undefined` while the models load or could not be read: nothing is known about the model
     * then.
     */
    modelName: string | null | undefined;
}

export interface IModelOptionsPresenter {
    vm: ModelOptionsVm;
    follow(modelId: string): void;
    load(): void;
    dispose(): void;
}

export const ModelOptionsPresenter = createAbstraction<IModelOptionsPresenter>(
    "NavigationMenusCms/ModelOptionsPresenter"
);

export namespace ModelOptionsPresenter {
    export type Interface = IModelOptionsPresenter;
    export type ViewModel = ModelOptionsVm;
}
