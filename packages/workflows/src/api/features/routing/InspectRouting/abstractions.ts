import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { TargetContextFolder } from "~/api/domain/review/types.js";
import type { RoutingInspection } from "~/api/domain/routing/types.js";
import type { RoutingDependencyError } from "~/api/domain/routing/errors.js";
import type { WorkflowValidationError } from "~/api/domain/workflow/errors.js";

export interface InspectRoutingInput {
    stepConfig: unknown;
    model: string;
    requesterId: string;
    folder: TargetContextFolder | null;
    now: Date;
}

export interface IInspectRoutingUseCaseErrors {
    validation: WorkflowValidationError;
    routing: RoutingDependencyError;
}

type UseCaseError = IInspectRoutingUseCaseErrors[keyof IInspectRoutingUseCaseErrors];

export interface IInspectRoutingUseCase {
    execute(input: InspectRoutingInput): Promise<Result<RoutingInspection, UseCaseError>>;
}

export const InspectRoutingUseCase =
    createAbstraction<IInspectRoutingUseCase>("InspectRoutingUseCase");

export namespace InspectRoutingUseCase {
    export type Interface = IInspectRoutingUseCase;
    export type Input = InspectRoutingInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<RoutingInspection, UseCaseError>>;
}
