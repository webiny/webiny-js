import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListAvailableEventsUseCase as UseCaseAbstraction,
    ListAvailableEventsGateway
} from "./abstractions.js";

class ListAvailableEventsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ListAvailableEventsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListAvailableEventsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListAvailableEventsUseCaseImpl,
    dependencies: [ListAvailableEventsGateway]
});
