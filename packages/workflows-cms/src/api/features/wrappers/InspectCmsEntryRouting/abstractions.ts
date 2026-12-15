import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { RoutingInspection } from "@webiny/workflows/api/domain/routing/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { WorkflowValidationError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { InspectRoutingUseCase } from "@webiny/workflows/api/features/routing/InspectRouting/index.js";

export interface InspectCmsEntryRoutingInput {
    stepConfig: unknown;
    model: string;
    requesterId: string;
    folderId?: string | null;
}

export interface IInspectCmsEntryRoutingUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    validation: WorkflowValidationError;
    persistence: WorkflowPersistenceError;
    inspect: InspectRoutingUseCase.Error;
}

type UseCaseError =
    IInspectCmsEntryRoutingUseCaseErrors[keyof IInspectCmsEntryRoutingUseCaseErrors];

export interface IInspectCmsEntryRoutingUseCase {
    execute(input: InspectCmsEntryRoutingInput): Promise<Result<RoutingInspection, UseCaseError>>;
}

export const InspectCmsEntryRoutingUseCase = createAbstraction<IInspectCmsEntryRoutingUseCase>(
    "InspectCmsEntryRoutingUseCase"
);

export namespace InspectCmsEntryRoutingUseCase {
    export type Interface = IInspectCmsEntryRoutingUseCase;
    export type Input = InspectCmsEntryRoutingInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<RoutingInspection, UseCaseError>>;
}
