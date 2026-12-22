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
    /** Written when given; an editor save leaves the stored stamp untouched. */
    systemStamp?: string;
    /** System writes only: fails with NavigationMenuChangedError when the latest revision differs. */
    base?: MenuWriteBase;
}

type IUpdateMenuRepositoryError =
    | NavigationMenuChangedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IUpdateMenuRepository {
    /** Updates an unlocked draft in place, otherwise creates a new revision from the latest one. */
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
