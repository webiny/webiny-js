import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { PENDING_UPLOAD_MODEL_ID } from "~/domain/pendingUpload/constants.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { PendingUploadModelProvider as Abstraction } from "./abstractions.js";

/*
 * Not memoized: the CMS already caches the model list for the request. The model is private, so
 * reading it needs no permission.
 */
class PendingUploadModelProviderImpl implements Abstraction.Interface {
    constructor(private getModel: GetModelUseCase.Interface) {}

    async get() {
        const result = await this.getModel.execute(PENDING_UPLOAD_MODEL_ID);
        if (result.isFail()) {
            return Result.fail(new FilePersistenceError(result.error));
        }
        return Result.ok(result.value);
    }
}

export const PendingUploadModelProvider = Abstraction.createImplementation({
    implementation: PendingUploadModelProviderImpl,
    dependencies: [GetModelUseCase]
});
