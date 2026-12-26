import { Result } from "@webiny/feature/api";
import { SigningKeys } from "~/api/features/signingKeys/abstractions.js";
import { GetJwksUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetJwksUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private signingKeys: SigningKeys.Interface) {}

    async execute() {
        const keys = await this.signingKeys.listPublic();
        if (keys.isFail()) {
            return Result.fail(keys.error);
        }

        const jwks: UseCaseAbstraction.Jwks = { keys: keys.value };
        return Result.ok(jwks);
    }
}

export const GetJwksUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetJwksUseCaseImpl,
    dependencies: [SigningKeys]
});
