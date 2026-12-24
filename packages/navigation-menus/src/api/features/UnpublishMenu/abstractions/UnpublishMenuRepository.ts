import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface UnpublishMenuRepositoryInput {
    revisionId: string;
}

type IUnpublishMenuRepositoryError = NavigationMenuNotFoundError | NavigationMenuPersistenceError;

export interface IUnpublishMenuRepository {
    execute(
        input: UnpublishMenuRepositoryInput
    ): Promise<Result<StoredNavigationMenu, IUnpublishMenuRepositoryError>>;
}

export const UnpublishMenuRepository = createAbstraction<IUnpublishMenuRepository>(
    "NavigationMenus/UnpublishMenuRepository"
);

export namespace UnpublishMenuRepository {
    export type Interface = IUnpublishMenuRepository;
    export type Input = UnpublishMenuRepositoryInput;
    export type Error = IUnpublishMenuRepositoryError;
}
