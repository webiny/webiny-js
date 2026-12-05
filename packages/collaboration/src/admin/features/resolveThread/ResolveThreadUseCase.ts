import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CollabThreadNotFoundError } from "~/admin/domain/errors.js";
import { CollaborationGateway } from "~/admin/features/api/abstractions.js";
import { ResolveThreadUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches threads, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class ResolveThreadUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CollaborationGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const value = await this.gateway.resolveThread(params.id);
            if (!value) {
                return Result.fail(new CollabThreadNotFoundError({ id: params.id }));
            }
            return Result.ok(value);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ResolveThreadUseCase = UseCaseAbstraction.createImplementation({
    implementation: ResolveThreadUseCaseImpl,
    dependencies: [CollaborationGateway]
});
