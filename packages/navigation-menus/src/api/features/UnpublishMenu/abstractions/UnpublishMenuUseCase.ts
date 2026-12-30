import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuStaleError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface UnpublishMenuInput {
    menuId: string;
    token: MenuEditToken;
}

type IUnpublishMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuStaleError
    | NavigationMenuPersistenceError;

export interface IUnpublishMenuUseCase {
    execute(
        input: UnpublishMenuInput
    ): Promise<Result<NavigationMenuWriteResult, IUnpublishMenuError>>;
}

export const UnpublishMenuUseCase = createAbstraction<IUnpublishMenuUseCase>(
    "NavigationMenus/UnpublishMenuUseCase"
);

export namespace UnpublishMenuUseCase {
    export type Interface = IUnpublishMenuUseCase;
    export type Input = UnpublishMenuInput;
    export type Error = IUnpublishMenuError;
}
