import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { EditorStepType } from "~/editor/domain/types.js";

export interface IListStepTypesErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListStepTypesErrors[keyof IListStepTypesErrors];

/*
 * Lists the step types the editor offers, in the server's order. A failure is the failed `Result`:
 * the API's error as a `GatewayError` with its code and data.
 */
export interface IListStepTypesUseCase {
    execute(): Promise<Result<EditorStepType[], UseCaseError>>;
}

export const ListStepTypesUseCase = createAbstraction<IListStepTypesUseCase>(
    "Workflows/ListStepTypesUseCase"
);

export namespace ListStepTypesUseCase {
    export type Interface = IListStepTypesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<EditorStepType[], UseCaseError>>;
}
