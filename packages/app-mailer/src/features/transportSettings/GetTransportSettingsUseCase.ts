import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetTransportSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TransportSettingsGateway } from "./abstractions.js";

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
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetTransportSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetTransportSettingsUseCaseImpl,
    dependencies: [TransportSettingsGateway]
});
