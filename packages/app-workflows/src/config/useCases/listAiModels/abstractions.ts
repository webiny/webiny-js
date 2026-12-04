import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { AiModel } from "~/editor/domain/types.js";

export interface IListAiModelsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListAiModelsErrors[keyof IListAiModelsErrors];

/*
 * Lists the AI models of the AI Power-Ups extension. Call it only when the AI step type is
 * available and has a config schema: the field exists only with the extension (R275). A failure is
 * the failed `Result`: the API's error as a `GatewayError` with its code and data.
 */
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
