import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface PublishMenuRepositoryInput {
    revisionId: string;
}

type IPublishMenuRepositoryError = NavigationMenuNotFoundError | NavigationMenuPersistenceError;

export interface IPublishMenuRepository {
    /** Publishes the revision; a previously published revision becomes unpublished. */
    execute(
        input: PublishMenuRepositoryInput
    ): Promise<Result<StoredNavigationMenu, IPublishMenuRepositoryError>>;
}

export const PublishMenuRepository = createAbstraction<IPublishMenuRepository>(
    "NavigationMenus/PublishMenuRepository"
);

export namespace PublishMenuRepository {
    export type Interface = IPublishMenuRepository;
    export type Input = PublishMenuRepositoryInput;
    export type Error = IPublishMenuRepositoryError;
}
