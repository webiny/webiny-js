import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { MenuRevisionRecord } from "./ListMenuRevisionsUseCase.js";

type IListMenuRevisionsRepositoryError =
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IListMenuRevisionsRepository {
    execute(
        menuId: string
    ): Promise<Result<MenuRevisionRecord[], IListMenuRevisionsRepositoryError>>;
}

export const ListMenuRevisionsRepository = createAbstraction<IListMenuRevisionsRepository>(
    "NavigationMenus/ListMenuRevisionsRepository"
);

export namespace ListMenuRevisionsRepository {
    export type Interface = IListMenuRevisionsRepository;
    export type Error = IListMenuRevisionsRepositoryError;
}
