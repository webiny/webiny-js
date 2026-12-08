import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UserNotFoundError } from "~/domain/adminUser/errors.js";
import { GetUserGateway } from "./abstractions/index.js";
import { GetUserUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class GetUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: GetUserGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        let user: GetUserGateway.Result | null;
        try {
            user = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!user) {
            return Result.fail(new UserNotFoundError(params.id));
        }

        return Result.ok(user);
    }
}

export const GetUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetUserUseCaseImpl,
    dependencies: [GetUserGateway]
});
