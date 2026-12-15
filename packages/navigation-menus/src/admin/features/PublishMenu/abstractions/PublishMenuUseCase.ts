import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { NavigationMenuStaleError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export interface IPublishMenuErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IPublishMenuErrors[keyof IPublishMenuErrors];

export interface IPublishMenuUseCase {
    execute(
        revisionId: string,
        token: MenuEditToken
    ): Promise<Result<MenuWriteResult, UseCaseError>>;
}

export const PublishMenuUseCase = createAbstraction<IPublishMenuUseCase>(
    "NavigationMenus/PublishMenuUseCase"
);

export namespace PublishMenuUseCase {
    export type Interface = IPublishMenuUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuWriteResult, UseCaseError>>;
}
