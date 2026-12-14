import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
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
    ): Promise<Result<NavigationMenu[], IDeleteMenuRevisionRepositoryError>>;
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

export interface NavigationMenuRevisionAfterDeletePayload {
    menuId: string;
    revisionId: string;
}

/** Hook into the menu lifecycle after a menu revision is deleted. */
export const NavigationMenuRevisionAfterDeleteEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuRevisionAfterDeletePayload>>
>("NavigationMenus/NavigationMenuRevisionAfterDeleteEventHandler");

export namespace NavigationMenuRevisionAfterDeleteEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuRevisionAfterDeletePayload>>;
    export type Event = DomainEvent<NavigationMenuRevisionAfterDeletePayload>;
}
