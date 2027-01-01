import { BaseError } from "@webiny/feature/api";
import type { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";

/**
 * The databases show that the project's root tenant isn't on the storage webiny.config makes the
 * default one. Started like this, the API would look like a new project, or run root on another
 * storage's data, so it stops. Nothing was moved or deleted: with the config put back, it starts.
 */
export class DefaultStorageChangedError extends BaseError<{ storage: string }> {
    override readonly code = "Tenancy/DefaultStorage/Changed" as const;

    private constructor(storage: TenantStorageId, message: string) {
        super({ message, data: { storage: storage.toString() } });
    }

    /** The default moved from storage `from`, which still holds root, to storage `to`. */
    static moved(from: TenantStorageId, to: TenantStorageId): DefaultStorageChangedError {
        return new DefaultStorageChangedError(
            to,
            `The root tenant is on ${from.describe()}, but webiny.config makes ${to.describe()} the default storage. Moving the default storage isn't supported yet. ${DefaultStorageChangedError.putBackOn(from, to)}`
        );
    }

    /** The default storage's database holds root, which was set up with another id. */
    static declaredAsAnother(
        recorded: TenantStorageId,
        declared: TenantStorageId
    ): DefaultStorageChangedError {
        return new DefaultStorageChangedError(
            declared,
            `The default storage's database was set up as ${recorded.describe()}, but webiny.config now declares it as ${declared.describe()}. A storage can't change its id once it has data, because tenants' records name it. ${DefaultStorageChangedError.putBackOn(recorded, declared)}`
        );
    }

    /** Root is in the database of `storage`, which was set up as `recorded`; the default has none. */
    static rootElsewhere(
        storage: TenantStorageId,
        recorded: TenantStorageId,
        defaultStorage: TenantStorageId
    ): DefaultStorageChangedError {
        const was = recorded.describe();
        return new DefaultStorageChangedError(
            defaultStorage,
            `The root tenant is in the database of ${storage.describe()}, which was set up as ${was}, and the default storage, ${defaultStorage.describe()}, has no root tenant. Check the storages' connections in webiny.config: that database has to be declared as ${was} again, as the default storage.`
        );
    }

    /** The default storage holds other tenants' data, and no storage of the config holds root. */
    static noRoot(storage: TenantStorageId): DefaultStorageChangedError {
        return new DefaultStorageChangedError(
            storage,
            `The default storage, ${storage.describe()}, holds other tenants' data but no root tenant, so it isn't a new project's database. Moving the default storage isn't supported yet. In webiny.config, make the storage the root tenant is on the default one again: declare the project's main storage, or put \`default\` back on that tenant storage.`
        );
    }

    private static putBackOn(storage: TenantStorageId, declared: TenantStorageId): string {
        if (storage.isMain()) {
            return "Declare the project's main storage in webiny.config again, with its own component, and no `default` tenant storage.";
        }
        const putBack = `In webiny.config, put \`default\` back on ${storage.describe()}`;
        return declared.isMain() ? `${putBack} and remove the main storage.` : `${putBack}.`;
    }
}
