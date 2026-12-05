import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CollaborationGateway } from "~/admin/features/api/abstractions.js";
import { ListMentionableUsersUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches threads, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class ListMentionableUsersUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CollaborationGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.listMentionableUsers());
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListMentionableUsersUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMentionableUsersUseCaseImpl,
    dependencies: [CollaborationGateway]
});
