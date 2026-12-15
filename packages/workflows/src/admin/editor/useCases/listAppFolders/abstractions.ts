import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { AppFolder } from "~/admin/editor/domain/types.js";

export interface ListAppFoldersParams {
    // The app whose folders the rule folder picker lists; the operation routes by it (R348).
    app: WorkflowAppKind;
    // The bare model id; `null` when no model is open.
    modelId: string | null;
}

export interface IListAppFoldersErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListAppFoldersErrors[keyof IListAppFoldersErrors];

/*
 * The folders of the app's folder type that the admin can see, root excluded (R292). A failure is
 * the failed `Result`: the gateway's error as a `DomainError`.
 */
export interface IListAppFoldersUseCase {
    execute(params: ListAppFoldersParams): Promise<Result<AppFolder[], UseCaseError>>;
}

export const ListAppFoldersUseCase = createAbstraction<IListAppFoldersUseCase>(
    "Workflows/ListAppFoldersUseCase"
);

export namespace ListAppFoldersUseCase {
    export type Interface = IListAppFoldersUseCase;
    export type Params = ListAppFoldersParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<AppFolder[], UseCaseError>>;
}
