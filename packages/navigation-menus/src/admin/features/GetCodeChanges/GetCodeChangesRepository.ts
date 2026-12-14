import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetCodeChangesGateway } from "./abstractions.js";
import { GetCodeChangesRepository as RepositoryAbstraction } from "./abstractions.js";

class GetCodeChangesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: GetCodeChangesGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute();
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetCodeChangesRepository = RepositoryAbstraction.createImplementation({
    implementation: GetCodeChangesRepositoryImpl,
    dependencies: [GetCodeChangesGateway]
});
