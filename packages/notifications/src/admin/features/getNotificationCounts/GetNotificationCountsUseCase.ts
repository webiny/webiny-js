import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { NotificationsGateway } from "~/admin/features/api/abstractions.js";
import { GetNotificationCountsUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: the presenter keeps its own list, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class GetNotificationCountsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: NotificationsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.counts());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetNotificationCountsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetNotificationCountsUseCaseImpl,
    dependencies: [NotificationsGateway]
});
