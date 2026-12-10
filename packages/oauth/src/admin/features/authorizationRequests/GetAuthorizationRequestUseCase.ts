import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { AuthorizationRequest } from "~/admin/domain/AuthorizationRequest.js";
import { AuthorizationRequestNotFoundError } from "~/admin/domain/errors.js";
import type { AuthorizationRequestDto } from "~/admin/domain/types.js";
import { GetAuthorizationRequestUseCase as UseCaseAbstraction } from "./abstractions.js";
import { AuthorizationRequestGateway } from "./abstractions.js";

// Has no repository: it does the repository's job itself.
class GetAuthorizationRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: AuthorizationRequestGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        let dto: AuthorizationRequestDto | null;
        try {
            dto = await this.gateway.get(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!dto) {
            return Result.fail(new AuthorizationRequestNotFoundError(id));
        }
        return Result.ok(AuthorizationRequest.fromDto(dto));
    }
}

export const GetAuthorizationRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetAuthorizationRequestUseCaseImpl,
    dependencies: [AuthorizationRequestGateway]
});
