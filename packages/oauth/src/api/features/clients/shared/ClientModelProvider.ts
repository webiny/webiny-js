import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CLIENT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { ClientModelProvider as Abstraction } from "./abstractions.js";

/*
 * Not memoized: the CMS already caches the model list for the request. The model is private, so
 * reading it needs no permission.
 */
class ClientModelProviderImpl implements Abstraction.Interface {
    constructor(private getModel: GetModelUseCase.Interface) {}

    async get() {
        const result = await this.getModel.execute(CLIENT_MODEL_ID);
        if (result.isFail()) {
            return Result.fail(OAuthPersistenceError.from(CLIENT_MODEL_ID, result.error));
        }
        return Result.ok(result.value);
    }
}

export const ClientModelProvider = Abstraction.createImplementation({
    implementation: ClientModelProviderImpl,
    dependencies: [GetModelUseCase]
});
