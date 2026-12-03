import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListCustomIconsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListCustomIconsGateway } from "./abstractions.js";

/** No repository: this use case does its job and turns the gateway's error into a failed `Result`. */
class ListCustomIconsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListCustomIconsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            const icons = await this.gateway.execute();
            return Result.ok(icons);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListCustomIconsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListCustomIconsUseCaseImpl,
    dependencies: [ListCustomIconsGateway]
});
