import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { parseIdentifier } from "@webiny/utils";
import { DeleteMenuRevisionRepository } from "./abstractions/index.js";
import { DeleteMenuRevisionUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { NavigationMenuRevisionAfterDeleteEvent } from "./events.js";
import { ListStoredMenuRevisionsRepository } from "~/api/features/ListStoredMenuRevisions/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPublishedRevisionDeleteError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";

class DeleteMenuRevisionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly listRevisions: ListStoredMenuRevisionsRepository.Interface,
        private readonly repository: DeleteMenuRevisionRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface
    ) {}

    async execute(revisionId: string): Promise<Result<void, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canDelete("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        let menuId: string;
        let version: number | null;
        try {
            ({ id: menuId, version } = parseIdentifier(revisionId));
        } catch {
            return Result.fail(
                new NavigationMenuValidationError("Revision id must be <menuId>#<version>.")
            );
        }
        if (version === null || !Number.isInteger(version)) {
            return Result.fail(
                new NavigationMenuValidationError("Revision id must be <menuId>#<version>.")
            );
        }

        const revisionsResult = await this.listRevisions.execute(menuId);
        if (revisionsResult.isFail()) {
            return Result.fail(revisionsResult.error);
        }
        const revisions = revisionsResult.value;

        const revision = revisions.find(item => item.id === revisionId);
        if (!revision) {
            return Result.fail(new NavigationMenuNotFoundError(revisionId));
        }
        if (revision.status === "published") {
            return Result.fail(new NavigationMenuPublishedRevisionDeleteError(revisionId));
        }
        if (revisions.length === 1) {
            return Result.fail(new NavigationMenuValidationError("Delete the menu instead."));
        }

        /*
         * Same rule as the CMS: only when the latest revision is deleted does the highest
         * remaining version take over.
         */
        let latestRevisionId: string | null = null;
        const isLatest = revisions.every(item => item.version <= revision.version);
        if (isLatest) {
            const remaining = revisions.filter(item => item.id !== revisionId);
            latestRevisionId = remaining.reduce((a, b) => (b.version > a.version ? b : a)).id;
        }

        const deleteResult = await this.repository.delete({ menuId, revisionId, latestRevisionId });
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
    dependencies: [
        NavigationMenuPermissions,
        ListStoredMenuRevisionsRepository,
        DeleteMenuRevisionRepository,
        EventPublisher
    ]
});
