import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";

//
// Params
//
export interface MovePageParams {
    id: string;
    folderId: string;
}

//
// UseCase
//
export interface IMovePageErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IMovePageErrors[keyof IMovePageErrors];

export interface IMovePageUseCase {
    execute(params: MovePageParams): Promise<Result<void, UseCaseError>>;
}

export const MovePageUseCase = createAbstraction<IMovePageUseCase>(
    "WebsiteBuilder/MovePageUseCase"
);

export namespace MovePageUseCase {
    export type Interface = IMovePageUseCase;
    export type Params = MovePageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

//
// Repository
//
export interface IMovePageRepositoryErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IMovePageRepositoryErrors[keyof IMovePageRepositoryErrors];

export interface IMovePageRepository {
    execute(id: string, folderId: string): Promise<Result<void, RepositoryError>>;
}

export const MovePageRepository = createAbstraction<IMovePageRepository>(
    "WebsiteBuilder/MovePageRepository"
);

export namespace MovePageRepository {
    export type Interface = IMovePageRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

//
// Gateway
//
export interface IMovePageGateway {
    /**
     * Throws `GatewayError` on any failure.
     */
    execute(id: string, folderId: string): Promise<void>;
}

export const MovePageGateway = createAbstraction<IMovePageGateway>(
    "WebsiteBuilder/MovePageGateway"
);

export namespace MovePageGateway {
    export type Interface = IMovePageGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
