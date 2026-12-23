import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { StoredNavigationMenuNode } from "~/api/domain/StoredNavigationMenu.js";
import type { MenuWriteBase } from "~/api/domain/MenuWriteBase.js";
import type { NavigationMenuChangedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface UpdateMenuRepositoryInput {
    menuId: string;
    title?: string;
    nodes?: StoredNavigationMenuNode[];
    settings?: Record<string, unknown> | null;
    // An editor save leaves the stored stamp untouched.
    systemStamp?: string;
    base?: MenuWriteBase;
}

type IUpdateMenuRepositoryError =
    | NavigationMenuChangedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IUpdateMenuRepository {
    execute(
        input: UpdateMenuRepositoryInput
    ): Promise<Result<StoredNavigationMenu, IUpdateMenuRepositoryError>>;
}

export const UpdateMenuRepository = createAbstraction<IUpdateMenuRepository>(
    "NavigationMenus/UpdateMenuRepository"
);

export namespace UpdateMenuRepository {
    export type Interface = IUpdateMenuRepository;
    export type Input = UpdateMenuRepositoryInput;
    export type Error = IUpdateMenuRepositoryError;
}
