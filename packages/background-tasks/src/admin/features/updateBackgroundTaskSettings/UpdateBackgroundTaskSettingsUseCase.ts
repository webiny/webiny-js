import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    UpdateBackgroundTaskSettingsGateway,
    UpdateBackgroundTaskSettingsUseCase as UseCaseAbstraction
} from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`.
 */
class UpdateBackgroundTaskSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: UpdateBackgroundTaskSettingsGateway.Interface) {}

    async execute(input: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const UpdateBackgroundTaskSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateBackgroundTaskSettingsUseCaseImpl,
    dependencies: [UpdateBackgroundTaskSettingsGateway]
});
