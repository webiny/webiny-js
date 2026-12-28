export { TenantStorageBackend } from "./abstractions.js";
export { TenantStorages } from "./abstractions.js";
export { RootTenantId } from "./RootTenantId.js";
export { TenantStorageId } from "./TenantStorageId.js";
export {
    DefaultTenantStorageRetiredError,
    DuplicateTenantStorageIdError,
    MainTenantStorageNotDefaultError,
    MultipleDefaultTenantStoragesError,
    NoDefaultTenantStorageError,
    TenantStorageNotRecordedError
} from "./errors.js";
export { createDefaultTenantStorageBackend } from "./createDefaultTenantStorageBackend.js";
