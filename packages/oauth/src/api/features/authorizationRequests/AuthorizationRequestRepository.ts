import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { AUTHORIZATION_REQUEST_MODEL_ID } from "~/api/domain/constants.js";
import { Expiry } from "~/api/domain/Expiry.js";
import { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";
import type { StoredAuthorizationRequestDto } from "~/api/domain/types.js";
import {
    createRecord,
    deleteRecord,
    getRecord,
    loadModel
} from "~/api/features/shared/cmsEntries.js";
import { AuthorizationRequestRepository as RepositoryAbstraction } from "./abstractions.js";

type Values = Omit<StoredAuthorizationRequestDto, "id">;

class AuthorizationRequestRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getModel: GetModelUseCase.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private createEntry: CreateEntryUseCase.Interface,
        private deleteEntry: DeleteEntryUseCase.Interface
    ) {}

    async create(request: AuthorizationRequest) {
        const model = await loadModel(this.getModel, AUTHORIZATION_REQUEST_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const { id, ...values } = request.toDto();
        return createRecord<Values>(this.createEntry, model.value, {
            id,
            values,
            expiresAt: request.expiresAt
        });
    }

    async get(id: string) {
        const model = await loadModel(this.getModel, AUTHORIZATION_REQUEST_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await getRecord<Values>(this.getEntryById, model.value, id);
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const record = result.value;
        if (!record || Expiry.at(record.values.expiresAt).hasPassed(Date.now())) {
            return Result.ok(null);
        }

        return Result.ok(AuthorizationRequest.fromStored({ ...record.values, id: record.id }));
    }

    async delete(id: string) {
        const model = await loadModel(this.getModel, AUTHORIZATION_REQUEST_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }
        return deleteRecord(this.deleteEntry, model.value, id);
    }
}

export const AuthorizationRequestRepository = RepositoryAbstraction.createImplementation({
    implementation: AuthorizationRequestRepositoryImpl,
    dependencies: [GetModelUseCase, GetEntryByIdUseCase, CreateEntryUseCase, DeleteEntryUseCase]
});
