import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    RestoreTrashBinItemUseCase as UseCaseAbstraction,
    TrashBinRestoreGateway
} from "./abstractions.js";

class RestoreTrashBinItemUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: TrashBinRestoreGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(id));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const RestoreTrashBinItemUseCase = UseCaseAbstraction.createImplementation({
    implementation: RestoreTrashBinItemUseCaseImpl,
    dependencies: [TrashBinRestoreGateway]
});
