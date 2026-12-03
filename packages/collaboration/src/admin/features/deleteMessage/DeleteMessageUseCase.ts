import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CollaborationGateway } from "~/admin/features/api/abstractions.js";
import { DeleteMessageUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches threads, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class DeleteMessageUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CollaborationGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            await this.gateway.deleteMessage(params.threadId, params.messageId);
            return Result.ok();
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const DeleteMessageUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteMessageUseCaseImpl,
    dependencies: [CollaborationGateway]
});
