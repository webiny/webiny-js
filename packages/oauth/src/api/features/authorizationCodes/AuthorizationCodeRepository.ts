import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { AUTHORIZATION_CODE_MODEL_ID } from "~/api/domain/constants.js";
import { Expiry } from "~/api/domain/Expiry.js";
import type { AuthorizationCode } from "~/api/domain/types.js";
import { createRecord, deleteRecord, getRecord } from "~/api/features/shared/cmsEntries.js";
import { loadModel, updateRecord } from "~/api/features/shared/cmsEntries.js";
import { AuthorizationCodeRepository as RepositoryAbstraction } from "./abstractions.js";

type Values = Omit<AuthorizationCode, "codeHash">;

const toValues = (code: AuthorizationCode): Values => {
    const { codeHash: _codeHash, ...values } = code;
    return values;
};

class AuthorizationCodeRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getModel: GetModelUseCase.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private createEntry: CreateEntryUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private deleteEntry: DeleteEntryUseCase.Interface
    ) {}

    async create(code: AuthorizationCode) {
        const model = await loadModel(this.getModel, AUTHORIZATION_CODE_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        return createRecord<Values>(this.createEntry, model.value, {
            id: code.codeHash,
            values: toValues(code),
            expiresAt: code.expiresAt
        });
    }

    async get(codeHash: string) {
        const model = await loadModel(this.getModel, AUTHORIZATION_CODE_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await getRecord<Values>(this.getEntryById, model.value, codeHash);
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const record = result.value;
        if (!record || Expiry.at(record.values.expiresAt).hasPassed(Date.now())) {
            return Result.ok(null);
        }

        const code: AuthorizationCode = {
            ...record.values,
            codeHash: record.id,
            usedAt: record.values.usedAt ?? null
        };
        return Result.ok(code);
    }

    async markUsed(codeHash: string, usedAt: number) {
        const model = await loadModel(this.getModel, AUTHORIZATION_CODE_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }
        return updateRecord<Values>(this.updateEntry, model.value, codeHash, { usedAt });
    }

    async delete(codeHash: string) {
        const model = await loadModel(this.getModel, AUTHORIZATION_CODE_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }
        return deleteRecord(this.deleteEntry, model.value, codeHash);
    }
}

export const AuthorizationCodeRepository = RepositoryAbstraction.createImplementation({
    implementation: AuthorizationCodeRepositoryImpl,
    dependencies: [
        GetModelUseCase,
        GetEntryByIdUseCase,
        CreateEntryUseCase,
        UpdateEntryUseCase,
        DeleteEntryUseCase
    ]
});
