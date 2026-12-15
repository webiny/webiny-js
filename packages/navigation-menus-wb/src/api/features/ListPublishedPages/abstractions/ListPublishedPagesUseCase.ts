import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";
import type { ListPublishedPagesInput } from "./ListPublishedPagesRepository.js";
import type { ListPublishedPagesOutput } from "./ListPublishedPagesRepository.js";

export interface IListPublishedPagesUseCase {
    /** Internal: no permission check. */
    execute(
        input: ListPublishedPagesInput
    ): Promise<Result<ListPublishedPagesOutput, WbNavigationPagesError>>;
}

export const ListPublishedPagesUseCase = createAbstraction<IListPublishedPagesUseCase>(
    "NavigationMenusWb/ListPublishedPagesUseCase"
);

export namespace ListPublishedPagesUseCase {
    export type Interface = IListPublishedPagesUseCase;
}
