import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";

export interface IListStepTypesErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListStepTypesErrors[keyof IListStepTypesErrors];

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
