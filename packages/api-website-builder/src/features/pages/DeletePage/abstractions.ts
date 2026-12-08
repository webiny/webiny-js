import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { WbPage } from "~/domain/page/abstractions.js";
import type { PageNotFoundError } from "~/domain/page/errors.js";
import type { PagePersistenceError } from "~/domain/page/errors.js";
import type { PageNotAuthorizedError } from "~/domain/page/errors.js";
import type { PageNotFoundTrashedError } from "~/domain/page/errors.js";

// ============================================================================
// Type Definitions
// ============================================================================

export interface IDeleteWbPageParams {
    id: string;
}

// ============================================================================
// Repository Abstraction
// ============================================================================

export interface IDeletePageRepository {
    execute(params: IDeleteWbPageParams): Promise<Result<void, RepositoryError>>;
}

export interface IDeletePageRepositoryErrors {
    notFound: PageNotFoundError;
    persistence: PagePersistenceError;
}

type RepositoryError = IDeletePageRepositoryErrors[keyof IDeletePageRepositoryErrors];

export const DeletePageRepository =
    createAbstraction<IDeletePageRepository>("Wb/DeletePageRepository");

export namespace DeletePageRepository {
    export type Interface = IDeletePageRepository;
    export type Params = IDeleteWbPageParams;
    export type Return = Promise<Result<void, RepositoryError>>;
    export type Error = RepositoryError;
}

// ============================================================================
// Use Case Abstraction
// ============================================================================

export interface IDeletePageUseCase {
    execute(params: IDeleteWbPageParams): Promise<Result<void, UseCaseError>>;
}

export interface IDeletePageUseCaseErrors {
    notAuthorized: PageNotAuthorizedError;
    notFound: PageNotFoundError;
    trashedNotFound: PageNotFoundTrashedError;
    persistence: PagePersistenceError;
}

type UseCaseError = IDeletePageUseCaseErrors[keyof IDeletePageUseCaseErrors];

/** Delete a page permanently, whether or not it is in the trash bin. */
export const DeletePageUseCase = createAbstraction<IDeletePageUseCase>("Wb/DeletePageUseCase");

export namespace DeletePageUseCase {
    export type Interface = IDeletePageUseCase;
    export type Params = IDeleteWbPageParams;
    export type Return = Promise<Result<void, UseCaseError>>;
    export type Error = UseCaseError;
}

// ============================================================================
// Event Payload Types
// ============================================================================

export interface PageBeforeDeletePayload {
    page: WbPage;
}

export interface PageAfterDeletePayload {
    page: WbPage;
}

// ============================================================================
// Event Handler Abstractions
// ============================================================================

/** Hook into page lifecycle before a page is deleted. */
export const PageBeforeDeleteEventHandler = createAbstraction<
    IEventHandler<DomainEvent<PageBeforeDeletePayload>>
>("Wb/PageBeforeDeleteEventHandler");

export namespace PageBeforeDeleteEventHandler {
    export type Interface = IEventHandler<DomainEvent<PageBeforeDeletePayload>>;
    export type Event = DomainEvent<PageBeforeDeletePayload>;
    export type Page = WbPage;
}

/** Hook into page lifecycle after a page is deleted. */
export const PageAfterDeleteEventHandler = createAbstraction<
    IEventHandler<DomainEvent<PageAfterDeletePayload>>
>("Wb/PageAfterDeleteEventHandler");

export namespace PageAfterDeleteEventHandler {
    export type Interface = IEventHandler<DomainEvent<PageAfterDeletePayload>>;
    export type Event = DomainEvent<PageAfterDeletePayload>;
    export type Page = WbPage;
}
