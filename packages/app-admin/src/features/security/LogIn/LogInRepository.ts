import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { LogInRepository as Abstraction } from "./abstractions.js";
import { LogInGateway } from "./abstractions.js";
import { IdentityMapper } from "./abstractions.js";

class LogInRepositoryImpl implements Abstraction.Interface {
    constructor(
        private gateway: LogInGateway.Interface,
        private mapper: IdentityMapper.Interface
    ) {}

    async login(): Abstraction.Return {
        let step: LogInGateway.Step;
        try {
            step = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (step.step === "selectTenant") {
            return Result.ok(step);
        }

        return Result.ok({ step: "done", identity: this.mapper.toIdentity(step.identity) });
    }
}

export const LogInRepository = Abstraction.createImplementation({
    implementation: LogInRepositoryImpl,
    dependencies: [LogInGateway, IdentityMapper]
});
