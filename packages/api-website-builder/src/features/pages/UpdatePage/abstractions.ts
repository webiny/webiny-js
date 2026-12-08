import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { WbPage } from "~/domain/page/abstractions.js";
import type { WbLocation } from "~/domain/shared/abstractions.js";
import type { ICmsEntrySystem } from "@webiny/api-headless-cms/types/index.js";
import { PageNotAuthorizedError } from "~/domain/page/errors.js";
import { PageNotFoundError } from "~/domain/page/errors.js";
import { PagePersistenceError } from "~/domain/page/errors.js";
import { PageValidationError } from "~/domain/page/errors.js";

// ============================================================================
// Type Definitions
// ============================================================================

export interface IUpdateWbPageData {
    location?: WbLocation;
    properties?: Record<string, any>;
    metadata?: Record<string, any>;
    bindings?: Record<string, any>;
    elements?: Record<string, any>;
    extensions?: Record<string, any>;
    system?: ICmsEntrySystem;
}

// ============================================================================
// Repository Abstraction
// ============================================================================

export interface IUpdatePageRepository {
    execute(id: string, data: IUpdateWbPageData): Promise<Result<WbPage, RepositoryError>>;
}

export interface IUpdatePageRepositoryErrors {
    validation: PageValidationError;
    notFound: PageNotFoundError;
    persistence: PagePersistenceError;
}

type RepositoryError = IUpdatePageRepositoryErrors[keyof IUpdatePageRepositoryErrors];

export const UpdatePageRepository =
    createAbstraction<IUpdatePageRepository>("Wb/UpdatePageRepository");

export namespace UpdatePageRepository {
    export type Interface = IUpdatePageRepository;
    export type UpdateData = IUpdateWbPageData;
    export type Return = Promise<Result<WbPage, RepositoryError>>;
    export type Error = RepositoryError;
}

// ============================================================================
// Use Case Abstraction
// ============================================================================

export interface IUpdatePageUseCase {
    execute(id: string, data: IUpdateWbPageData): Promise<Result<WbPage, UseCaseError>>;
}

export interface IUpdatePageUseCaseErrors {
    notAuthorized: PageNotAuthorizedError;
    validation: PageValidationError;
    notFound: PageNotFoundError;
    persistence: PagePersistenceError;
}

type UseCaseError = IUpdatePageUseCaseErrors[keyof IUpdatePageUseCaseErrors];

/** Update a page. */
export const UpdatePageUseCase = createAbstraction<IUpdatePageUseCase>("Wb/UpdatePageUseCase");

export namespace UpdatePageUseCase {
    export type Interface = IUpdatePageUseCase;
    export type UpdateData = IUpdateWbPageData;
    export type Return = Promise<Result<WbPage, UseCaseError>>;
    export type Error = UseCaseError;
    export type Page = WbPage;
}

// ============================================================================
// Event Payload Types
// ============================================================================

export interface PageBeforeUpdatePayload {
    /** The stored revision being updated. */
    original: WbPage;
    /** The update request, as received. */
    input: {
        id: string;
        data: IUpdateWbPageData;
    };
    /**
     * What gets saved: `original` with `input.data` applied. Handlers can edit it.
     */
    page: WbPage;
}

export interface PageAfterUpdatePayload {
    original: WbPage;
    input: {
        id: string;
        data: IUpdateWbPageData;
    };
    page: WbPage;
}

// ============================================================================
// Event Handler Abstractions
// ============================================================================

/** Hook into page lifecycle before a page is updated. */
export const PageBeforeUpdateEventHandler = createAbstraction<
    IEventHandler<DomainEvent<PageBeforeUpdatePayload>>
>("Wb/PageBeforeUpdateEventHandler");

export namespace PageBeforeUpdateEventHandler {
    export type Interface = IEventHandler<DomainEvent<PageBeforeUpdatePayload>>;
    export type Event = DomainEvent<PageBeforeUpdatePayload>;
    export type Page = WbPage;
}

/** Hook into page lifecycle after a page is updated. */
export const PageAfterUpdateEventHandler = createAbstraction<
    IEventHandler<DomainEvent<PageAfterUpdatePayload>>
>("Wb/PageAfterUpdateEventHandler");

export namespace PageAfterUpdateEventHandler {
    export type Interface = IEventHandler<DomainEvent<PageAfterUpdatePayload>>;
    export type Event = DomainEvent<PageAfterUpdatePayload>;
    export type Page = WbPage;
}
