import { createAbstraction } from "@webiny/feature/admin";
import type { SelectOptionDto } from "@webiny/admin-ui";
import type { ModelOption } from "~/admin/domain/ModelOption.js";

export interface ModelOptionsVm {
    /** The describe answer is pending. */
    loading: boolean;
    models: ModelOption[];
    /** The failed describe's message; the models are then empty. */
    error: string | null;
    /** The described models, then the followed model they cannot show (once they are loaded). */
    options: SelectOptionDto[];
    /**
     * The followed model's name, `null` when none is followed or it is not listed; `undefined`
     * while the models load or could not be read: nothing is known about the model then.
     */
    modelName: string | null | undefined;
}

export interface IModelOptionsPresenter {
    vm: ModelOptionsVm;
    /** Follows the stored model id; empty when none is picked. Called whenever it changes. */
    follow(modelId: string): void;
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
