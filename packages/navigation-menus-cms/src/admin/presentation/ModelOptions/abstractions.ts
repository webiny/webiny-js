import { createAbstraction } from "@webiny/feature/admin";
import type { ModelOption } from "~/admin/domain/ModelOption.js";

export interface ModelOptionsVm {
    /** The describe answer is pending. */
    loading: boolean;
    models: ModelOption[];
    /** The failed describe's message; the models are then empty. */
    error: string | null;
}

export interface IModelOptionsPresenter {
    vm: ModelOptionsVm;
    /** Reads the models through `describeNodeType("cmsModel")`; called on mount. */
    load(): void;
    /** Drops a pending answer; called on unmount. */
    dispose(): void;
}

export const ModelOptionsPresenter = createAbstraction<IModelOptionsPresenter>(
    "NavigationMenusCms/ModelOptionsPresenter"
);

export namespace ModelOptionsPresenter {
    export type Interface = IModelOptionsPresenter;
    export type ViewModel = ModelOptionsVm;
}
