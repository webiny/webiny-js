import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { AiTool } from "~/admin/editor/domain/types.js";

export interface IListAiToolsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListAiToolsErrors[keyof IListAiToolsErrors];

/*
 * Lists the tools an AI step may use. Called only with the AI editor (R275). A failure is the
 * failed `Result`: the API's error as a `DomainError` with its code and data.
 */
export interface IListAiToolsUseCase {
    execute(): Promise<Result<AiTool[], UseCaseError>>;
}

export const ListAiToolsUseCase = createAbstraction<IListAiToolsUseCase>(
    "Workflows/ListAiToolsUseCase"
);

export namespace ListAiToolsUseCase {
    export type Interface = IListAiToolsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<AiTool[], UseCaseError>>;
}
