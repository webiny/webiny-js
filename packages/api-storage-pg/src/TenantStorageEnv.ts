// A deep import: the package root pulls in all of api-core.
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import { TENANT_STORAGES_ENV, TenantStorageEnvEntry } from "./TenantStorageEnvEntry.js";

/** The extra storages listed in `WEBINY_TENANT_STORAGES`. */
export class TenantStorageEnv {
    private constructor(readonly entries: TenantStorageEnvEntry[]) {}

    /**
     * The variable's value, checked: a malformed one stops the API with a message naming the
     * variable, rather than a connection error later. Unset or empty means no storages.
     */
    static parse(raw: string | undefined): TenantStorageEnv {
        if (!raw) {
            return new TenantStorageEnv([]);
        }

        let parsed: unknown;
        try {
            parsed = JSON.parse(raw);
        } catch (error) {
            throw new Error(
                `${TENANT_STORAGES_ENV} isn't valid JSON: ${error instanceof Error ? error.message : String(error)}.`
            );
        }
        if (!Array.isArray(parsed)) {
            throw new Error(`${TENANT_STORAGES_ENV} must be a JSON list of storages.`);
        }

        return new TenantStorageEnv(
            parsed.map((entry, index) => TenantStorageEnvEntry.parse(entry, index))
        );
    }

    /**
     * Stops the API unless the list marks the storage the build has as the default one, and no
     * other.
     *
     * @param defaultId the default storage's id. Left out when the build has a main storage.
     */
    assertDefault(defaultId: string | undefined): void {
        const marked = this.entries.filter(entry => entry.isDefault()).map(entry => entry.id);
        const expected = defaultId === undefined ? [] : [defaultId];
        if (marked.join() === expected.join()) {
            return;
        }
        const names = marked.map(id => `"${id}"`).join(", ") || "none";
        const built = TenantStorageId.orMain(defaultId).describe();
        throw new Error(
            `The API was built with ${built} as the default storage, but ${TENANT_STORAGES_ENV} marks ${names} with \`default\`. Set the variable from the webiny.config the API was built from, or build again.`
        );
    }
}
