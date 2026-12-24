import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuStatus } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuIdentity } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface ListMenusInput {
    search?: string;
    language?: string;
    limit?: number;
    after?: string;
}

export interface ListMenusMeta {
    cursor: string | null;
    hasMoreItems: boolean;
    totalCount: number;
}

export interface NavigationMenuListItem {
    menuId: string;
    title: string;
    language?: string;
    status: NavigationMenuStatus;
    version: number;
    savedOn: string;
    savedBy: NavigationMenuIdentity;
    groupId: string;
    slug: string;
    isRoot: boolean;
    duplicating: boolean;
    publishedRevisionId: string | null;
}

export interface ListMenusOutput {
    items: NavigationMenuListItem[];
    meta: ListMenusMeta;
}

type IListMenusError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuPersistenceError;

export interface IListMenusUseCase {
    execute(input?: ListMenusInput): Promise<Result<ListMenusOutput, IListMenusError>>;
}

export const ListMenusUseCase = createAbstraction<IListMenusUseCase>(
    "NavigationMenus/ListMenusUseCase"
);

export namespace ListMenusUseCase {
    export type Interface = IListMenusUseCase;
    export type Input = ListMenusInput;
    export type Output = ListMenusOutput;
    export type Error = IListMenusError;
}
