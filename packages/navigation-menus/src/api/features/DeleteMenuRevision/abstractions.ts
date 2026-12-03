import { createAbstraction, type Result } from "@webiny/feature/api";
import type { DomainEvent, IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError,
    NavigationMenuPublishedRevisionDeleteError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";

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
}

type IDeleteMenuRevisionRepositoryError =
    | NavigationMenuNotFoundError
    | NavigationMenuPublishedRevisionDeleteError
    | NavigationMenuValidationError
    | NavigationMenuPersistenceError;

export interface IDeleteMenuRevisionRepository {
    /**
     * Reads the revisions of the menu once, rejects a missing, published or only revision,
     * and deletes the revision. When the latest revision is deleted, the highest remaining
     * version becomes the latest.
     */
    execute(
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
