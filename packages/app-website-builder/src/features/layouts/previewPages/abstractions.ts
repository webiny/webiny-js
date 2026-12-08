import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { DocumentBindings } from "@webiny/website-builder-sdk";
import type { ElementMap } from "@webiny/website-builder-sdk";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";

// A page that can be picked to preview a layout with.
export interface LayoutPreviewPageOption {
    id: string;
    title: string;
    path: string;
}

// A page as it's delivered (with its global components), rendered inside the layout open in the editor.
export interface LayoutPreviewPage {
    id: string;
    properties: Record<string, any>;
    elements: ElementMap;
    bindings: DocumentBindings;
}

// Gateway

export interface ILayoutPreviewPagesGateway {
    // A page as it's delivered (not raw): with its global components and overrides merged.
    // `null` when the API returns no page and no error.
    getPage(id: string): Promise<LayoutPreviewPage | null>;
}

export const LayoutPreviewPagesGateway = createAbstraction<ILayoutPreviewPagesGateway>(
    "WebsiteBuilder/LayoutPreviewPagesGateway"
);

export namespace LayoutPreviewPagesGateway {
    export type Interface = ILayoutPreviewPagesGateway;
}

// Use cases

/**
 * The errors listing the pages to preview a layout with can fail with: those of listing pages.
 */
export interface IListLayoutPreviewPagesErrors {
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type ListUseCaseError = IListLayoutPreviewPagesErrors[keyof IListLayoutPreviewPagesErrors];

export interface IListLayoutPreviewPagesUseCase {
    // The most recently saved pages, or the pages matching `search` (their title, path, ...).
    execute(search?: string): Promise<Result<LayoutPreviewPageOption[], ListUseCaseError>>;
}

export const ListLayoutPreviewPagesUseCase = createAbstraction<IListLayoutPreviewPagesUseCase>(
    "WebsiteBuilder/ListLayoutPreviewPagesUseCase"
);

export namespace ListLayoutPreviewPagesUseCase {
    export type Interface = IListLayoutPreviewPagesUseCase;
    export type Error = ListUseCaseError;
    export type Return = Promise<Result<LayoutPreviewPageOption[], ListUseCaseError>>;
}

/**
 * The errors loading the page to preview a layout with can fail with. An error the API returns
 * arrives as a `DomainError` with its code, e.g. "WebsiteBuilder/Page/NotFound".
 */
export interface IGetLayoutPreviewPageErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type GetUseCaseError = IGetLayoutPreviewPageErrors[keyof IGetLayoutPreviewPageErrors];

export interface IGetLayoutPreviewPageUseCase {
    execute(pageId: string): Promise<Result<LayoutPreviewPage, GetUseCaseError>>;
}

export const GetLayoutPreviewPageUseCase = createAbstraction<IGetLayoutPreviewPageUseCase>(
    "WebsiteBuilder/GetLayoutPreviewPageUseCase"
);

export namespace GetLayoutPreviewPageUseCase {
    export type Interface = IGetLayoutPreviewPageUseCase;
    export type Error = GetUseCaseError;
    export type Return = Promise<Result<LayoutPreviewPage, GetUseCaseError>>;
}
