import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    GetCurrentUserUseCase as UseCaseAbstraction,
    GetCurrentUserGateway
} from "./abstractions/index.js";

class GetCurrentUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: GetCurrentUserGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const GetCurrentUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetCurrentUserUseCaseImpl,
    dependencies: [GetCurrentUserGateway]
});
