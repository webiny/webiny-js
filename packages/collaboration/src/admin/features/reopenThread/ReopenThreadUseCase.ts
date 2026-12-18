import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CollabThreadNotFoundError } from "~/admin/domain/errors.js";
import { CollaborationGateway } from "~/admin/features/api/abstractions.js";
import { ReopenThreadUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches threads, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class ReopenThreadUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CollaborationGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const value = await this.gateway.reopenThread(params.id);
            if (!value) {
                return Result.fail(new CollabThreadNotFoundError({ id: params.id }));
            }
            return Result.ok(value);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ReopenThreadUseCase = UseCaseAbstraction.createImplementation({
    implementation: ReopenThreadUseCaseImpl,
    dependencies: [CollaborationGateway]
});
