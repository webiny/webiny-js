import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

type IDeleteMenuRepositoryError = NavigationMenuPersistenceError;

export interface IDeleteMenuRepository {
    /** Permanently deletes every revision of the menu. A menu that does not exist is ok. */
    execute(menuId: string): Promise<Result<void, IDeleteMenuRepositoryError>>;
}

export const DeleteMenuRepository = createAbstraction<IDeleteMenuRepository>(
    "NavigationMenus/DeleteMenuRepository"
);

export namespace DeleteMenuRepository {
    export type Interface = IDeleteMenuRepository;
    export type Error = IDeleteMenuRepositoryError;
}
