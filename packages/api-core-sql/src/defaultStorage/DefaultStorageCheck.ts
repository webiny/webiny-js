// Deep import: the package root pulls in all of api-core.
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import { SqlStorageContents } from "~/storage/SqlStorageContents.js";
import type { SqlStorages } from "~/storage/SqlStorages.js";
import { DefaultStorageChangedError } from "./DefaultStorageChangedError.js";

/**
 * Whether the default storage is still the one the project's root tenant is on, for a hosting type
 * without deployed state to compare its config with. It reads every declared storage instead: root's
 * record names the storage root was created on. Their schema must be set up already
 * (`runSqlSchemaSetups`).
 */
export class DefaultStorageCheck {
    private constructor(private readonly storages: SqlStorages) {}

    static of(storages: SqlStorages): DefaultStorageCheck {
        return new DefaultStorageCheck(storages);
    }

    /**
     * Stops the start when it isn't (`DefaultStorageChangedError`). One read per storage.
     *
     * It can't tell two cases from a new project: the old default storage is declared no more and
     * the new one is empty, and the same storage now points at an empty database.
     */
    async assertUnchanged(): Promise<void> {
        const defaultStorage = this.storages.getDefault();
        const defaultId = TenantStorageId.from(defaultStorage.id);
        const defaultContents = SqlStorageContents.of(defaultStorage);

        const recordedOnDefault = await defaultContents.getRootStorage();
        for (const storage of this.storages.getOthers()) {
            const id = TenantStorageId.from(storage.id);
            const recorded = await SqlStorageContents.of(storage).getRootStorage();
            if (recorded?.equals(id)) {
                throw DefaultStorageChangedError.moved(id, defaultId);
            }
            // With a root of its own on the default storage, this one is an old project's leftover.
            if (recorded && !recordedOnDefault) {
                throw DefaultStorageChangedError.rootElsewhere(id, recorded, defaultId);
            }
        }

        if (recordedOnDefault) {
            if (!recordedOnDefault.equals(defaultId)) {
                throw DefaultStorageChangedError.declaredAsAnother(recordedOnDefault, defaultId);
            }
            return;
        }
        if (await defaultContents.hasOtherTenants()) {
            throw DefaultStorageChangedError.noRoot(defaultId);
        }
    }
}
