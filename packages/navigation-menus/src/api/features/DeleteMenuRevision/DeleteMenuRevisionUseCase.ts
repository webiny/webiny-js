import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import {
    DeleteMenuRevisionRepository,
    DeleteMenuRevisionUseCase as UseCaseAbstraction
} from "./abstractions.js";
import { NavigationMenuRevisionAfterDeleteEvent } from "./events.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import {
    NavigationMenuNotAuthorizedError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";

const REVISION_ID_PATTERN = /^[^#]+#\d+$/;

class DeleteMenuRevisionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly repository: DeleteMenuRevisionRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface
    ) {}

    async execute(revisionId: string): Promise<Result<void, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canDelete("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        if (!REVISION_ID_PATTERN.test(revisionId)) {
            return Result.fail(
                new NavigationMenuValidationError("Revision id must be <menuId>#<version>.")
            );
        }
        const menuId = revisionId.split("#")[0];

        const deleteResult = await this.repository.execute({ menuId, revisionId });
        if (deleteResult.isFail()) {
            return Result.fail(deleteResult.error);
        }

        await this.eventPublisher.publish(
            new NavigationMenuRevisionAfterDeleteEvent({ menuId, revisionId })
        );

        return Result.ok();
    }
}

export const DeleteMenuRevisionUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteMenuRevisionUseCaseImpl,
    dependencies: [NavigationMenuPermissions, DeleteMenuRevisionRepository, EventPublisher]
});
