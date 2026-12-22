import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";

export interface WebsiteBuilderPageFolderExistsInput {
    id: string;
}

export interface IWebsiteBuilderPageFolderExistsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
}

type UseCaseError =
    IWebsiteBuilderPageFolderExistsUseCaseErrors[keyof IWebsiteBuilderPageFolderExistsUseCaseErrors];

export interface IWebsiteBuilderPageFolderExistsUseCase {
    execute(input: WebsiteBuilderPageFolderExistsInput): Promise<Result<boolean, UseCaseError>>;
}

export const WebsiteBuilderPageFolderExistsUseCase =
    createAbstraction<IWebsiteBuilderPageFolderExistsUseCase>(
        "WebsiteBuilderPageFolderExistsUseCase"
    );

export namespace WebsiteBuilderPageFolderExistsUseCase {
    export type Interface = IWebsiteBuilderPageFolderExistsUseCase;
    export type Input = WebsiteBuilderPageFolderExistsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
