import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { AiModel } from "~/admin/editor/domain/types.js";

export interface IListAiModelsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListAiModelsErrors[keyof IListAiModelsErrors];

export interface IListAiModelsUseCase {
    execute(): Promise<Result<AiModel[], UseCaseError>>;
}

export const ListAiModelsUseCase = createAbstraction<IListAiModelsUseCase>(
    "Workflows/ListAiModelsUseCase"
);

export namespace ListAiModelsUseCase {
    export type Interface = IListAiModelsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<AiModel[], UseCaseError>>;
}
