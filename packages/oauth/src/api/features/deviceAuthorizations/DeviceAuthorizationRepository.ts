import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { DEVICE_AUTHORIZATION_MODEL_ID } from "~/api/domain/constants.js";
import { Expiry } from "~/api/domain/Expiry.js";
import type { DeviceAuthorization } from "~/api/domain/types.js";
import type { OAuthRecord } from "~/api/features/shared/cmsEntries.js";
import { createRecord, deleteRecord, getRecord } from "~/api/features/shared/cmsEntries.js";
import { listRecords, loadModel, updateRecord } from "~/api/features/shared/cmsEntries.js";
import { DeviceAuthorizationRepository as RepositoryAbstraction } from "./abstractions.js";

type Values = Omit<DeviceAuthorization, "deviceCodeHash">;

/*
 * User codes are short, so an expired login could still hold one that a new login was given. The
 * newest live one wins; a few is plenty to find it.
 */
const USER_CODE_LIST_LIMIT = 10;

const toValues = (authorization: DeviceAuthorization): Values => {
    const { deviceCodeHash: _deviceCodeHash, ...values } = authorization;
    return values;
};

const toAuthorization = (record: OAuthRecord<Values>): DeviceAuthorization => {
    return {
        ...record.values,
        deviceCodeHash: record.id,
        grantId: record.values.grantId ?? null,
        tenant: record.values.tenant ?? null,
        lastPolledAt: record.values.lastPolledAt ?? null
    };
};

class DeviceAuthorizationRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getModel: GetModelUseCase.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private createEntry: CreateEntryUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private deleteEntry: DeleteEntryUseCase.Interface,
        private listLatestEntries: ListLatestEntriesUseCase.Interface
    ) {}

    async create(authorization: DeviceAuthorization) {
        const model = await loadModel(this.getModel, DEVICE_AUTHORIZATION_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        return createRecord<Values>(this.createEntry, model.value, {
            id: authorization.deviceCodeHash,
            values: toValues(authorization),
            expiresAt: authorization.expiresAt
        });
    }

    async get(deviceCodeHash: string) {
        const model = await loadModel(this.getModel, DEVICE_AUTHORIZATION_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await getRecord<Values>(this.getEntryById, model.value, deviceCodeHash);
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const record = result.value;
        if (!record || Expiry.at(record.values.expiresAt).hasPassed(Date.now())) {
            return Result.ok(null);
        }
        return Result.ok(toAuthorization(record));
    }

    async getByUserCode(userCode: string) {
        const model = await loadModel(this.getModel, DEVICE_AUTHORIZATION_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await listRecords<Values>(this.listLatestEntries, model.value, {
            where: { userCode },
            limit: USER_CODE_LIST_LIMIT
        });
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const now = Date.now();
        let found: DeviceAuthorization | null = null;
        for (const record of result.value) {
            if (Expiry.at(record.values.expiresAt).hasPassed(now)) {
                continue;
            }
            if (!found || record.values.createdAt > found.createdAt) {
                found = toAuthorization(record);
            }
        }
        return Result.ok(found);
    }

    async update(deviceCodeHash: string, changes: RepositoryAbstraction.Changes) {
        const model = await loadModel(this.getModel, DEVICE_AUTHORIZATION_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }
        return updateRecord<Values>(this.updateEntry, model.value, deviceCodeHash, changes);
    }

    async delete(deviceCodeHash: string) {
        const model = await loadModel(this.getModel, DEVICE_AUTHORIZATION_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }
        return deleteRecord(this.deleteEntry, model.value, deviceCodeHash);
    }
}

export const DeviceAuthorizationRepository = RepositoryAbstraction.createImplementation({
    implementation: DeviceAuthorizationRepositoryImpl,
    dependencies: [
        GetModelUseCase,
        GetEntryByIdUseCase,
        CreateEntryUseCase,
        UpdateEntryUseCase,
        DeleteEntryUseCase,
        ListLatestEntriesUseCase
    ]
});
