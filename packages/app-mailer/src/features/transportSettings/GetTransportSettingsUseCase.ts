import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    GetTransportSettingsUseCase as UseCaseAbstraction,
    TransportSettingsGateway
} from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`. Settings that were never saved are not a failure: they come back with
 * `settings: null`.
 */
class GetTransportSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: TransportSettingsGateway.Interface) {}

    async execute(transport: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.get(transport));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const GetTransportSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetTransportSettingsUseCaseImpl,
    dependencies: [TransportSettingsGateway]
});
