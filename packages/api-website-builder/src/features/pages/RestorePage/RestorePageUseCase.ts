import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { EventPublisher as EventPublisherAbstraction } from "@webiny/api-core/features/eventPublisher/index.js";
import { RestorePageRepository } from "./abstractions.js";
import { RestorePageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PageAfterRestoreEvent } from "./events.js";
import { PageBeforeRestoreEvent } from "./events.js";
import { WbPermissions } from "~/features/permissions/abstractions.js";
import { PageNotAuthorizedError } from "~/domain/page/errors.js";
import { GetDeletedPageByIdUseCase } from "~/features/pages/GetDeletedPageById/index.js";

class RestorePageUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private permissions: WbPermissions.Interface,
        private eventPublisher: EventPublisherAbstraction.Interface,
        private getDeletedPageById: GetDeletedPageByIdUseCase.Interface,
        private repository: RestorePageRepository.Interface
    ) {}

    public async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        // Get the page first to include in events and for item-level permission check
        const getResult = await this.getDeletedPageById.execute(params.id);

        if (getResult.isFail()) {
            return Result.fail(getResult.error);
        }

        const page = getResult.value;

        const canDelete = await this.permissions.canDelete("page", page);
        if (!canDelete) {
            return Result.fail(new PageNotAuthorizedError());
        }

        // Publish before delete event
        const beforeEvent = new PageBeforeRestoreEvent({
            page
        });

        await this.eventPublisher.publish(beforeEvent);

        // Execute the delete operation
        const result = await this.repository.execute(params);

        if (result.isFail()) {
            return result;
        }

        // Publish after delete event
        const afterEvent = new PageAfterRestoreEvent({
            page
        });

        await this.eventPublisher.publish(afterEvent);

        return result;
    }
}

export const RestorePageUseCase = UseCaseAbstraction.createImplementation({
    implementation: RestorePageUseCaseImpl,
    dependencies: [WbPermissions, EventPublisher, GetDeletedPageByIdUseCase, RestorePageRepository]
});
