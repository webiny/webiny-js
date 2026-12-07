import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { SendTestMailUseCase as UseCaseAbstraction } from "./abstractions.js";
import { SendTestMailGateway } from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`.
 */
class SendTestMailUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: SendTestMailGateway.Interface) {}

    async execute(to: string): UseCaseAbstraction.Return {
        try {
            await this.gateway.execute(to);
            return Result.ok();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const SendTestMailUseCase = UseCaseAbstraction.createImplementation({
    implementation: SendTestMailUseCaseImpl,
    dependencies: [SendTestMailGateway]
});
