import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { FolderExistsParams } from "~/admin/editor/appGateway/IWorkflowEditorAppGateway.js";

export interface FolderExistsUseCaseParams extends FolderExistsParams {
    // The app whose folder a rule names; the operation routes by it (R348).
    app: WorkflowAppKind;
}

export interface IFolderExistsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IFolderExistsErrors[keyof IFolderExistsErrors];

/*
 * Whether a rule's folder still exists. `false` for a deleted folder is an answer, not an error; a
 * missing answer fails (R346). A failure is the failed `Result`: the API's error as a
 * `DomainError` with its code and data, recognized with `error.is(code)`.
 */
export interface IFolderExistsUseCase {
    execute(params: FolderExistsUseCaseParams): Promise<Result<boolean, UseCaseError>>;
}

export const FolderExistsUseCase = createAbstraction<IFolderExistsUseCase>(
    "Workflows/FolderExistsUseCase"
);

export namespace FolderExistsUseCase {
    export type Interface = IFolderExistsUseCase;
    export type Params = FolderExistsUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
