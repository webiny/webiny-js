import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { PermanentlyDeleteEntryRepository as RepositoryAbstraction } from "./abstractions.js";
import { PermanentlyDeleteEntryGateway } from "./abstractions.js";

class PermanentlyDeleteEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: PermanentlyDeleteEntryGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        return Result.ok();
    }
}

export const PermanentlyDeleteEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: PermanentlyDeleteEntryRepositoryImpl,
    dependencies: [PermanentlyDeleteEntryGateway]
});
