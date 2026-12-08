import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { FileNotFoundError } from "~/domain/file/errors.js";
import type { FmFile } from "../shared/types.js";
import { GetFileRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetFileGateway } from "./abstractions.js";
import { type GetFileGatewayParams } from "./abstractions.js";

class GetFileRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: GetFileGateway.Interface) {}

    async execute(params: GetFileGatewayParams): RepositoryAbstraction.Return {
        let file: FmFile | null;
        try {
            file = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!file) {
            return Result.fail(new FileNotFoundError(params.id));
        }

        return Result.ok(file);
    }
}

export const GetFileRepository = RepositoryAbstraction.createImplementation({
    implementation: GetFileRepositoryImpl,
    dependencies: [GetFileGateway]
});
