import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { VariantNotFoundError } from "~/domain/Experiment/errors.js";
import { ExperimentsGateway } from "../abstractions.js";
import { GetVariantUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class GetVariantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            const value = await this.gateway.getVariant(id);
            if (!value) {
                return Result.fail(new VariantNotFoundError(id));
            }
            return Result.ok(value);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const GetVariantUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetVariantUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
