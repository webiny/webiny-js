import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { NotificationsGateway } from "~/admin/features/api/abstractions.js";
import { MarkAllNotificationsReadUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: the presenter keeps its own list, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class MarkAllNotificationsReadUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: NotificationsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.markAllRead());
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const MarkAllNotificationsReadUseCase = UseCaseAbstraction.createImplementation({
    implementation: MarkAllNotificationsReadUseCaseImpl,
    dependencies: [NotificationsGateway]
});
