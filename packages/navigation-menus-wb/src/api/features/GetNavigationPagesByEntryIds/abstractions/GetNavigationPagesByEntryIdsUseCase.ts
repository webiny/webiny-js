import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { WbNavigationPage } from "~/api/domain/WbNavigationPage.js";
import type { GetNavigationPagesByEntryIdsError } from "./GetNavigationPagesByEntryIdsRepository.js";
import type { GetNavigationPagesByEntryIdsInput } from "./GetNavigationPagesByEntryIdsRepository.js";

export interface IGetNavigationPagesByEntryIdsUseCase {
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
