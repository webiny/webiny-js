import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UploadUserFileRepository as RepositoryAbstraction } from "./abstractions.js";
import { UploadUserFileGateway } from "./abstractions.js";

class UploadUserFileRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: UploadUserFileGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            const upload = await this.gateway.execute(params);
            return Result.ok(upload);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UploadUserFileRepository = RepositoryAbstraction.createImplementation({
    implementation: UploadUserFileRepositoryImpl,
    dependencies: [UploadUserFileGateway]
});
