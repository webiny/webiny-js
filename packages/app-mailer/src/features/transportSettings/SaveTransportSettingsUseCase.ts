import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { SaveTransportSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TransportSettingsGateway } from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`.
 */
class SaveTransportSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: TransportSettingsGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.save(params.transport, params.settings));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const SaveTransportSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: SaveTransportSettingsUseCaseImpl,
    dependencies: [TransportSettingsGateway]
});
