import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuIdentity } from "~/api/domain/NavigationMenu.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface GetMenuInput {
    menuId: string;
    /** "latest" (default), "published", or a revision id (`<menuId>#000N`). */
    revision?: "latest" | "published" | string;
}

export interface NavigationMenuDetails {
    menu: NavigationMenu;
    group: NavigationMenuGroup;
    record: NavigationMenuSettingsRecord;
    publishedRevisionId: string | null;
    /** Built from the latest revision, whichever revision was requested. */
    token: MenuEditToken;
}

type IGetMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IGetMenuUseCase {
    execute(input: GetMenuInput): Promise<Result<NavigationMenuDetails, IGetMenuError>>;
}

export const GetMenuUseCase = createAbstraction<IGetMenuUseCase>("NavigationMenus/GetMenuUseCase");

export namespace GetMenuUseCase {
    export type Interface = IGetMenuUseCase;
    export type Input = GetMenuInput;
    export type Output = NavigationMenuDetails;
    export type Error = IGetMenuError;
}

export interface GetMenuRepositoryOutput {
    menu: NavigationMenu;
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
