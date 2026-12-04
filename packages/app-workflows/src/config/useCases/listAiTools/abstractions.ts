import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { AiTool } from "~/editor/domain/types.js";

export interface IListAiToolsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListAiToolsErrors[keyof IListAiToolsErrors];

/*
 * Lists the tools an AI step may use. Called only with the AI editor (R275). A failure is the
 * failed `Result`: the API's error as a `GatewayError` with its code and data.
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
