import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CollaborationGateway } from "~/admin/features/api/abstractions.js";
import { CreateThreadUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches threads, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class CreateThreadUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CollaborationGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.createThread(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CreateThreadUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateThreadUseCaseImpl,
    dependencies: [CollaborationGateway]
});
