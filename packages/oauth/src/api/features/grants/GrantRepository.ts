import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";
import { Grant } from "~/api/domain/Grant.js";
import type { GrantDto } from "~/api/domain/types.js";
import type { OAuthRecord } from "~/api/features/shared/cmsEntries.js";
import { createRecord, deleteRecord, getRecord } from "~/api/features/shared/cmsEntries.js";
import { listRecords, loadModel, updateRecord } from "~/api/features/shared/cmsEntries.js";
import { GrantRepository as RepositoryAbstraction } from "./abstractions.js";

// The identity's id is stored on its own too, so grants can be listed by identity.
type Values = Omit<GrantDto, "id"> & { identityId: string };

// More grants than one user or tenant could reasonably hold.
const LIST_LIMIT = 10000;

const toValues = (grant: Grant): Values => {
    const { id: _id, ...values } = grant.toDto();
    return { ...values, identityId: grant.identity.id };
};

const toGrant = (record: OAuthRecord<Values>): Grant => {
    const { identityId: _identityId, ...values } = record.values;
    return Grant.fromStored({
        ...values,
        id: record.id,
        lastUsedAt: values.lastUsedAt ?? null,
        revokedAt: values.revokedAt ?? null
    });
};

class GrantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getModel: GetModelUseCase.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private createEntry: CreateEntryUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private deleteEntry: DeleteEntryUseCase.Interface,
        private listLatestEntries: ListLatestEntriesUseCase.Interface
    ) {}

    async create(grant: Grant) {
        const model = await loadModel(this.getModel, GRANT_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        return createRecord<Values>(this.createEntry, model.value, {
            id: grant.id,
            values: toValues(grant),
            expiresAt: grant.expiresAt
        });
    }

    async get(id: string) {
        const model = await loadModel(this.getModel, GRANT_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await getRecord<Values>(this.getEntryById, model.value, id);
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        if (!result.value) {
            return Result.ok(null);
        }
        const grant = toGrant(result.value);
        if (grant.hasExpired(Date.now())) {
            return Result.ok(null);
        }
        return Result.ok(grant);
    }

    async update(id: string, changes: RepositoryAbstraction.Changes) {
        const model = await loadModel(this.getModel, GRANT_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }
        return updateRecord<Values>(this.updateEntry, model.value, id, changes);
    }

    async delete(id: string) {
        const model = await loadModel(this.getModel, GRANT_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }
        return deleteRecord(this.deleteEntry, model.value, id);
    }

    async list(filter: RepositoryAbstraction.ListFilter) {
        const model = await loadModel(this.getModel, GRANT_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const where: Record<string, string> = {};
        if (filter.tenant) {
            where.tenant = filter.tenant;
        }
        if (filter.identityId) {
            where.identityId = filter.identityId;
        }

        const result = await listRecords<Values>(this.listLatestEntries, model.value, {
            where,
            limit: LIST_LIMIT
        });
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const now = Date.now();
        const grants: Grant[] = [];
        for (const record of result.value) {
            const grant = toGrant(record);
            if (!filter.includeExpired && grant.hasExpired(now)) {
                continue;
            }
            grants.push(grant);
        }
        return Result.ok(grants);
    }
}

export const GrantRepository = RepositoryAbstraction.createImplementation({
    implementation: GrantRepositoryImpl,
    dependencies: [
        GetModelUseCase,
        GetEntryByIdUseCase,
        CreateEntryUseCase,
        UpdateEntryUseCase,
        DeleteEntryUseCase,
        ListLatestEntriesUseCase
    ]
});
