import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    TrashBinBulkActionUseCase as UseCaseAbstraction,
    TrashBinBulkActionGateway
} from "./abstractions.js";

class TrashBinBulkActionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: TrashBinBulkActionGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const TrashBinBulkActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: TrashBinBulkActionUseCaseImpl,
    dependencies: [TrashBinBulkActionGateway]
});
