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
export interface DeletePageParams {
    id: string;
    permanently: boolean;
}

//
// UseCase
//

/**
 * The errors deleting a page can fail with. An extension adds its own error class here with a
 * module augmentation, so `result.error.is(code)` autocompletes the code and narrows `data`.
 */
export interface IDeletePageErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    // A decorator's confirmation dialog was dismissed (for example the workflows review warning).
    cancelled: PageActionCancelledError;
    domain: DomainError;
}

type UseCaseError = IDeletePageErrors[keyof IDeletePageErrors];

export interface IDeletePageUseCase {
    execute(params: DeletePageParams): Promise<Result<void, UseCaseError>>;
}

export const DeletePageUseCase = createAbstraction<IDeletePageUseCase>(
    "WebsiteBuilder/DeletePageUseCase"
);

export namespace DeletePageUseCase {
    export type Interface = IDeletePageUseCase;
    export type Params = DeletePageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

//
// Repository
//
export interface IDeletePageRepositoryErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IDeletePageRepositoryErrors[keyof IDeletePageRepositoryErrors];

export interface IDeletePageRepository {
    execute(page: Page, permanently: boolean): Promise<Result<void, RepositoryError>>;
}

export const DeletePageRepository = createAbstraction<IDeletePageRepository>(
    "WebsiteBuilder/DeletePageRepository"
);

export namespace DeletePageRepository {
    export type Interface = IDeletePageRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

//
// Gateway
//
export interface IDeletePageGateway {
    /**
     * Throws `GatewayError` on any failure.
     */
    execute(id: string, permanently: boolean): Promise<void>;
}

export const DeletePageGateway = createAbstraction<IDeletePageGateway>(
    "WebsiteBuilder/DeletePageGateway"
);

export namespace DeletePageGateway {
    export type Interface = IDeletePageGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
