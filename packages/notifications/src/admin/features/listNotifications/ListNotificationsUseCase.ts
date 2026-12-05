import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { NotificationsGateway } from "~/admin/features/api/abstractions.js";
import { ListNotificationsUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: the presenter keeps its own list, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class ListNotificationsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: NotificationsGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.list(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListNotificationsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListNotificationsUseCaseImpl,
    dependencies: [NotificationsGateway]
});
