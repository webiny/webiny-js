import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ModelNotAuthorizedError } from "~/domain/contentModel/errors.js";
import type { ModelNotFoundError } from "~/domain/contentModel/errors.js";

// Gateway

export interface ICancelDeleteModelGateway {
    execute(modelId: string): Promise<void>;
}

export const CancelDeleteModelGateway = createAbstraction<ICancelDeleteModelGateway>(
    "CancelDeleteModelGateway"
);

export namespace CancelDeleteModelGateway {
    export type Interface = ICancelDeleteModelGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

// Repository

export interface ICancelDeleteModelRepositoryErrors {
    notFound: ModelNotFoundError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = ICancelDeleteModelRepositoryErrors[keyof ICancelDeleteModelRepositoryErrors];

export interface ICancelDeleteModelRepository {
    execute(modelId: string): Promise<Result<void, RepositoryError>>;
}

export const CancelDeleteModelRepository = createAbstraction<ICancelDeleteModelRepository>(
    "CancelDeleteModelRepository"
);

export namespace CancelDeleteModelRepository {
    export type Interface = ICancelDeleteModelRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// UseCase

export interface ICancelDeleteModelErrors {
    notFound: ModelNotFoundError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ICancelDeleteModelErrors[keyof ICancelDeleteModelErrors];

export interface ICancelDeleteModelUseCase {
    execute(modelId: string): Promise<Result<void, UseCaseError>>;
}

export const CancelDeleteModelUseCase = createAbstraction<ICancelDeleteModelUseCase>(
    "CancelDeleteModelUseCase"
);

export namespace CancelDeleteModelUseCase {
    export type Interface = ICancelDeleteModelUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
