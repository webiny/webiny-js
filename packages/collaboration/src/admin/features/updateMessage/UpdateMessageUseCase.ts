import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CollabMessageNotFoundError } from "~/admin/domain/errors.js";
import { CollaborationGateway } from "~/admin/features/api/abstractions.js";
import { UpdateMessageUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches threads, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class UpdateMessageUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CollaborationGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const value = await this.gateway.updateMessage(
                params.threadId,
                params.messageId,
                params.body
            );
            if (!value) {
                return Result.fail(
                    new CollabMessageNotFoundError({
                        threadId: params.threadId,
                        messageId: params.messageId
                    })
                );
            }
            return Result.ok(value);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const UpdateMessageUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateMessageUseCaseImpl,
    dependencies: [CollaborationGateway]
});
