import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";

export interface IListNavigationModelsRepository {
    /** Public models eligible for navigation menus, in one storage call. */
    execute(): Promise<Result<CmsModel[], CmsNavigationEntriesError>>;
}

export const ListNavigationModelsRepository = createAbstraction<IListNavigationModelsRepository>(
    "NavigationMenusCms/ListNavigationModelsRepository"
);

export namespace ListNavigationModelsRepository {
    export type Interface = IListNavigationModelsRepository;
}
