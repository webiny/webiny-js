import type { CmsModel } from "~/types.js";
import type { IDeleteCmsModelTask } from "~/admin/viewsGraphql.js";
import type { DeleteModelUseCase } from "~/features/model/deleteModel/abstractions.js";
import type { ModelDeleteConfirmationInvalidError } from "~/domain/contentModel/errors.js";

export enum FullyDeleteModelStateStatus {
    NONE = 0,
    UNDERSTOOD = 1,
    CONFIRMED = 2,
    PROCESSED = 3,
    ERROR = 999
}

/**
 * What the full-delete dialog shows: the delete use case's error (a backend extension's refusal
 * included, see `IDeleteModelErrors`), or the dialog's own wrong-confirmation error.
 */
export type FullyDeleteModelDialogError =
    | DeleteModelUseCase.Error
    | ModelDeleteConfirmationInvalidError;

export interface IFullyDeleteModelState {
    status: FullyDeleteModelStateStatus;
    confirmation: string;
    model: CmsModel;
    error: FullyDeleteModelDialogError | null;
    task: IDeleteCmsModelTask | null;
}
