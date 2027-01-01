import { createFeature } from "@webiny/feature/api";
import { StoredApiKeysReader } from "./StoredApiKeysReader.js";
import { StoredRolesReader } from "./StoredRolesReader.js";
import { StoredTeamsReader } from "./StoredTeamsReader.js";
import { StoredUsersReader } from "./StoredUsersReader.js";

/*
 * For the core storages that tenants can move away from. Each one also registers its own reader of
 * key-value records, because the store has no operation that lists all of a tenant's.
 */
export const CoreDataReadersFeature = createFeature({
    name: "Tenancy/CoreDataReaders",
    register(container) {
        container.register(StoredRolesReader);
        container.register(StoredTeamsReader);
        container.register(StoredApiKeysReader);
        // One per tenant scope: it keeps the users between pages.
        container.register(StoredUsersReader).inSingletonScope();
    }
});
