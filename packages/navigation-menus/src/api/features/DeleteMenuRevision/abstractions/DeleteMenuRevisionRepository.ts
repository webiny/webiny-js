import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface DeleteMenuRevisionRepositoryInput {
    menuId: string;
    revisionId: string;
    /** The revision that becomes the latest one; null when the deleted revision is not the latest. */
    latestRevisionId: string | null;
}

type IDeleteMenuRevisionRepositoryError =
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IDeleteMenuRevisionRepository {
    /** All revisions of the menu, one read. */
    listRevisions(
        menuId: string
    ): Promise<Result<StoredNavigationMenu[], IDeleteMenuRevisionRepositoryError>>;
    delete(
        input: DeleteMenuRevisionRepositoryInput
    ): Promise<Result<void, IDeleteMenuRevisionRepositoryError>>;
}

export const DeleteMenuRevisionRepository = createAbstraction<IDeleteMenuRevisionRepository>(
    "NavigationMenus/DeleteMenuRevisionRepository"
);

export namespace DeleteMenuRevisionRepository {
    export type Interface = IDeleteMenuRevisionRepository;
    export type Input = DeleteMenuRevisionRepositoryInput;
    export type Error = IDeleteMenuRevisionRepositoryError;
}
