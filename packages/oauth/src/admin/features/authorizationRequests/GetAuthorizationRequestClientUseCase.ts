import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ConsentClient } from "~/admin/domain/ConsentClient.js";
import { AuthorizationRequestNotFoundError } from "~/admin/domain/errors.js";
import type { ConsentClientDto } from "~/admin/domain/types.js";
import { GetAuthorizationRequestClientUseCase as UseCaseAbstraction } from "./abstractions.js";
import { AuthorizationRequestGateway } from "./abstractions.js";

// Has no repository: it does the repository's job itself.
class GetAuthorizationRequestClientUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: AuthorizationRequestGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        let dto: ConsentClientDto | null;
        try {
            dto = await this.gateway.getClient(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!dto) {
            return Result.fail(new AuthorizationRequestNotFoundError(id));
        }
        return Result.ok(ConsentClient.fromDto(dto));
    }
}

export const GetAuthorizationRequestClientUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetAuthorizationRequestClientUseCaseImpl,
    dependencies: [AuthorizationRequestGateway]
});
