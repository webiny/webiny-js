import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { NotificationNotFoundError } from "~/admin/domain/errors.js";
import { NotificationsGateway } from "~/admin/features/api/abstractions.js";
import { ArchiveNotificationUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: the presenter keeps its own list, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class ArchiveNotificationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: NotificationsGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const notification = await this.gateway.archive(params.id);
            if (!notification) {
                return Result.fail(new NotificationNotFoundError({ id: params.id }));
            }
            return Result.ok(notification);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ArchiveNotificationUseCase = UseCaseAbstraction.createImplementation({
    implementation: ArchiveNotificationUseCaseImpl,
    dependencies: [NotificationsGateway]
});
