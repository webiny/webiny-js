import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Page } from "~/domain/Page/Page.js";
import type { PageActionCancelledError } from "~/domain/Page/errors.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";

//
// Params
//
export interface DeletePageRevisionParams {
    id: string;
}

//
// UseCase
//
export interface IDeletePageRevisionErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    // A decorator's confirmation dialog was dismissed (for example the workflows review warning).
    cancelled: PageActionCancelledError;
    domain: DomainError;
}

type UseCaseError = IDeletePageRevisionErrors[keyof IDeletePageRevisionErrors];

export interface IDeletePageRevisionUseCase {
    execute(params: DeletePageRevisionParams): Promise<Result<void, UseCaseError>>;
}

export const DeletePageRevisionUseCase = createAbstraction<IDeletePageRevisionUseCase>(
    "WebsiteBuilder/DeletePageRevisionUseCase"
);

export namespace DeletePageRevisionUseCase {
    export type Interface = IDeletePageRevisionUseCase;
    export type Params = DeletePageRevisionParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

//
// Repository
//
export interface IDeletePageRevisionRepositoryErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IDeletePageRevisionRepositoryErrors[keyof IDeletePageRevisionRepositoryErrors];

export interface IDeletePageRevisionRepository {
    execute(page: Page): Promise<Result<void, RepositoryError>>;
}

export const DeletePageRevisionRepository = createAbstraction<IDeletePageRevisionRepository>(
    "WebsiteBuilder/DeletePageRevisionRepository"
);

export namespace DeletePageRevisionRepository {
    export type Interface = IDeletePageRevisionRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

//
// Gateway
//
export interface IDeletePageRevisionGateway {
    /**
     * Throws `GatewayError` on any failure.
     */
    execute(id: string): Promise<void>;
}

export const DeletePageRevisionGateway = createAbstraction<IDeletePageRevisionGateway>(
    "WebsiteBuilder/DeletePageRevisionGateway"
);

export namespace DeletePageRevisionGateway {
    export type Interface = IDeletePageRevisionGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
