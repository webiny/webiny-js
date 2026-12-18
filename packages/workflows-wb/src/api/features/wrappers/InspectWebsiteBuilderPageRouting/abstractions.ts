import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { RoutingInspection } from "@webiny/workflows/api/domain/routing/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { InspectRoutingUseCase } from "@webiny/workflows/api/features/routing/InspectRouting/index.js";

export interface InspectWebsiteBuilderPageRoutingInput {
    stepConfig: unknown;
    requesterId: string;
    folderId?: string | null;
}

export interface IInspectWebsiteBuilderPageRoutingUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
    inspect: InspectRoutingUseCase.Error;
}

type UseCaseError =
    IInspectWebsiteBuilderPageRoutingUseCaseErrors[keyof IInspectWebsiteBuilderPageRoutingUseCaseErrors];

export interface IInspectWebsiteBuilderPageRoutingUseCase {
    execute(
        input: InspectWebsiteBuilderPageRoutingInput
    ): Promise<Result<RoutingInspection, UseCaseError>>;
}

export const InspectWebsiteBuilderPageRoutingUseCase =
    createAbstraction<IInspectWebsiteBuilderPageRoutingUseCase>(
        "InspectWebsiteBuilderPageRoutingUseCase"
    );

export namespace InspectWebsiteBuilderPageRoutingUseCase {
    export type Interface = IInspectWebsiteBuilderPageRoutingUseCase;
    export type Input = InspectWebsiteBuilderPageRoutingInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<RoutingInspection, UseCaseError>>;
}
