import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuPublishedRevisionDeleteError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

type IDeleteMenuRevisionError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuPublishedRevisionDeleteError
    | NavigationMenuPersistenceError;

export interface IDeleteMenuRevisionUseCase {
    /** `revisionId` is `<menuId>#<version>`. */
    execute(revisionId: string): Promise<Result<void, IDeleteMenuRevisionError>>;
}

export const DeleteMenuRevisionUseCase = createAbstraction<IDeleteMenuRevisionUseCase>(
    "NavigationMenus/DeleteMenuRevisionUseCase"
);

export namespace DeleteMenuRevisionUseCase {
    export type Interface = IDeleteMenuRevisionUseCase;
    export type Error = IDeleteMenuRevisionError;
}
