import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuIdentity } from "~/api/domain/NavigationMenu.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { GetMenuInput } from "./GetMenuUseCase.js";

export interface GetMenuRepositoryOutput {
    menu: StoredNavigationMenu;
    publishedRevisionId: string | null;
    token: MenuEditToken;
    /** Of the latest revision, whichever revision was requested. */
    latestSavedBy: NavigationMenuIdentity;
}

type IGetMenuRepositoryError = NavigationMenuNotFoundError | NavigationMenuPersistenceError;

export interface IGetMenuRepository {
    execute(input: GetMenuInput): Promise<Result<GetMenuRepositoryOutput, IGetMenuRepositoryError>>;
}

export const GetMenuRepository = createAbstraction<IGetMenuRepository>(
    "NavigationMenus/GetMenuRepository"
);

export namespace GetMenuRepository {
    export type Interface = IGetMenuRepository;
    export type Input = GetMenuInput;
    export type Output = GetMenuRepositoryOutput;
    export type Error = IGetMenuRepositoryError;
}
