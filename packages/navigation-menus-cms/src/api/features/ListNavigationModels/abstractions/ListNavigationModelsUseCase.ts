import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";

export interface IListNavigationModelsUseCase {
    /** Internal: no permission check. */
    execute(): Promise<Result<CmsModel[], CmsNavigationEntriesError>>;
}

export const ListNavigationModelsUseCase = createAbstraction<IListNavigationModelsUseCase>(
    "NavigationMenusCms/ListNavigationModelsUseCase"
);

export namespace ListNavigationModelsUseCase {
    export type Interface = IListNavigationModelsUseCase;
}
