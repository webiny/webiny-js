import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { FILE_UPLOAD_REQUEST_MODEL_ID } from "~/api/domain/constants.js";
import { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import { FileUploadRequestModelProvider as Abstraction } from "./abstractions.js";

/*
 * Not memoized: the CMS already caches the model list for the request. The model is private, so
 * reading it needs no permission.
 */
class FileUploadRequestModelProviderImpl implements Abstraction.Interface {
    constructor(private getModel: GetModelUseCase.Interface) {}

    async get() {
        const result = await this.getModel.execute(FILE_UPLOAD_REQUEST_MODEL_ID);
        if (result.isFail()) {
            return Result.fail(FileUploadRequestPersistenceError.from(result.error));
        }
        return Result.ok(result.value);
    }
}

export const FileUploadRequestModelProvider = Abstraction.createImplementation({
    implementation: FileUploadRequestModelProviderImpl,
    dependencies: [GetModelUseCase]
});
