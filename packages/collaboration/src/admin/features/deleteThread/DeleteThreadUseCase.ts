import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CollaborationGateway } from "~/admin/features/api/abstractions.js";
import { DeleteThreadUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches threads, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class DeleteThreadUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CollaborationGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            await this.gateway.deleteThread(params.id);
            return Result.ok();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DeleteThreadUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteThreadUseCaseImpl,
    dependencies: [CollaborationGateway]
});
