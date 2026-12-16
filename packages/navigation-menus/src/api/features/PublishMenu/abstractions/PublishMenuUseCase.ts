import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuStaleError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export type PublishMenuOrigin = "editor" | "system";

export interface PublishMenuInput {
    /** `<menuId>#<version>`. */
    revisionId: string;
    /** Required for the "editor" origin; ignored for "system". */
    token?: MenuEditToken;
    /** Defaults to "editor". */
    origin?: PublishMenuOrigin;
}

type IPublishMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuStaleError
    | NavigationMenuPersistenceError;

export interface IPublishMenuUseCase {
    execute(input: PublishMenuInput): Promise<Result<NavigationMenuWriteResult, IPublishMenuError>>;
}

export const PublishMenuUseCase = createAbstraction<IPublishMenuUseCase>(
    "NavigationMenus/PublishMenuUseCase"
);

export namespace PublishMenuUseCase {
    export type Interface = IPublishMenuUseCase;
    export type Input = PublishMenuInput;
    export type Error = IPublishMenuError;
}
