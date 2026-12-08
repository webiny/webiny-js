import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetBackgroundTaskSettingsGateway } from "./abstractions.js";
import { GetBackgroundTaskSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`.
 */
class GetBackgroundTaskSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: GetBackgroundTaskSettingsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetBackgroundTaskSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetBackgroundTaskSettingsUseCaseImpl,
    dependencies: [GetBackgroundTaskSettingsGateway]
});
