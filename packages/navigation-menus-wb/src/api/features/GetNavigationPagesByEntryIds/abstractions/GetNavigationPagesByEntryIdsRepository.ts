import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ListPagesUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import type { WbNavigationPage } from "~/api/domain/WbNavigationPage.js";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";
import type { WbNavigationPagesValidationError } from "~/api/domain/errors.js";

export interface GetNavigationPagesByEntryIdsInput {
    entryIds: string[];
    // A page in another language is marked, not left out.
    language?: string | null;
}

export interface GetNavigationPagesByEntryIdsQuery {
    entryIds: string[];
    language: string | null;
}

export interface IGetNavigationPagesByEntryIdsErrors {
    listPages: ListPagesUseCase.Error;
    persistence: WbNavigationPagesError;
    validation: WbNavigationPagesValidationError;
}

export type GetNavigationPagesByEntryIdsError =
    IGetNavigationPagesByEntryIdsErrors[keyof IGetNavigationPagesByEntryIdsErrors];

export interface IGetNavigationPagesByEntryIdsRepository {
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
