import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { ListMenusMeta } from "./ListMenusUseCase.js";

export interface ListMenusRepositoryInput {
    search?: string;
    language?: string;
    limit: number;
    after?: string;
}

export interface ListedNavigationMenu {
    menu: StoredNavigationMenu;
    publishedRevisionId: string | null;
}

export interface ListMenusRepositoryOutput {
    items: ListedNavigationMenu[];
    meta: ListMenusMeta;
}

export interface IListMenusRepository {
    execute(
        input: ListMenusRepositoryInput
    ): Promise<Result<ListMenusRepositoryOutput, NavigationMenuPersistenceError>>;
}

export const ListMenusRepository = createAbstraction<IListMenusRepository>(
    "NavigationMenus/ListMenusRepository"
);

export namespace ListMenusRepository {
    export type Interface = IListMenusRepository;
    export type Input = ListMenusRepositoryInput;
    export type Output = ListMenusRepositoryOutput;
}
