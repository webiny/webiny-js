import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { AUTHORIZATION_CODE_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { AuthorizationCodeModelProvider as Abstraction } from "./abstractions.js";

/*
 * Not memoized: the CMS already caches the model list for the request. The model is private, so
 * reading it needs no permission.
 */
class AuthorizationCodeModelProviderImpl implements Abstraction.Interface {
    constructor(private getModel: GetModelUseCase.Interface) {}

    async get() {
        const result = await this.getModel.execute(AUTHORIZATION_CODE_MODEL_ID);
        if (result.isFail()) {
            return Result.fail(
                OAuthPersistenceError.from(AUTHORIZATION_CODE_MODEL_ID, result.error)
            );
        }
        return Result.ok(result.value);
    }
}

export const AuthorizationCodeModelProvider = Abstraction.createImplementation({
    implementation: AuthorizationCodeModelProviderImpl,
    dependencies: [GetModelUseCase]
});
