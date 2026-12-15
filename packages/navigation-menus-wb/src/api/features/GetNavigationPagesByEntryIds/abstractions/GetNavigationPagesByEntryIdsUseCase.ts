import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { WbNavigationPage } from "~/api/domain/WbNavigationPage.js";
import type { GetNavigationPagesByEntryIdsError } from "./GetNavigationPagesByEntryIdsRepository.js";
import type { GetNavigationPagesByEntryIdsInput } from "./GetNavigationPagesByEntryIdsRepository.js";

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
