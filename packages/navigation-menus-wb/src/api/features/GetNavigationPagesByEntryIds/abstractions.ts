import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ListPagesUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import type { WbNavigationPage } from "~/api/domain/WbNavigationPage.js";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";
import type { WbNavigationPagesValidationError } from "~/api/domain/errors.js";

export interface GetNavigationPagesByEntryIdsInput {
    /** At most 50 unique ids. */
    entryIds: string[];
    /** The menu's language: a page in another language is marked, not left out. */
    language?: string | null;
}

export interface GetNavigationPagesByEntryIdsQuery {
    /** Unique, at least one. */
    entryIds: string[];
    language: string | null;
}

export interface IGetNavigationPagesByEntryIdsErrors {
    listPages: ListPagesUseCase.Error;
    persistence: WbNavigationPagesError;
    validation: WbNavigationPagesValidationError;
}

type GetNavigationPagesByEntryIdsError =
    IGetNavigationPagesByEntryIdsErrors[keyof IGetNavigationPagesByEntryIdsErrors];

export interface IGetNavigationPagesByEntryIdsRepository {
    /**
     * The latest revisions through Website Builder's page list, with the caller's access, then one
     * published read for those pages.
     */
    execute(
        query: GetNavigationPagesByEntryIdsQuery
    ): Promise<Result<WbNavigationPage[], GetNavigationPagesByEntryIdsError>>;
}

export const GetNavigationPagesByEntryIdsRepository =
    createAbstraction<IGetNavigationPagesByEntryIdsRepository>(
        "NavigationMenusWb/GetNavigationPagesByEntryIdsRepository"
    );

export namespace GetNavigationPagesByEntryIdsRepository {
    export type Interface = IGetNavigationPagesByEntryIdsRepository;
    export type Error = GetNavigationPagesByEntryIdsError;
    export type Return = Promise<Result<WbNavigationPage[], GetNavigationPagesByEntryIdsError>>;
}

export interface IGetNavigationPagesByEntryIdsUseCase {
    /**
     * The pages the caller can open, for the page picker; a page the caller cannot open is absent.
     * The caller needs Website Builder page read.
     */
    execute(
        input: GetNavigationPagesByEntryIdsInput
    ): Promise<Result<WbNavigationPage[], GetNavigationPagesByEntryIdsError>>;
}

export const GetNavigationPagesByEntryIdsUseCase =
    createAbstraction<IGetNavigationPagesByEntryIdsUseCase>(
        "NavigationMenusWb/GetNavigationPagesByEntryIdsUseCase"
    );

export namespace GetNavigationPagesByEntryIdsUseCase {
    export type Interface = IGetNavigationPagesByEntryIdsUseCase;
    export type Input = GetNavigationPagesByEntryIdsInput;
    export type Error = GetNavigationPagesByEntryIdsError;
    export type Return = Promise<Result<WbNavigationPage[], GetNavigationPagesByEntryIdsError>>;
}
