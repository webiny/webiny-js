export { useContentEntriesPresenter } from "~/presentation/contentEntries/list/useContentEntriesPresenter.js";
export { ContentEntryListConfig } from "~/admin/config/contentEntries/index.js";
export { TableRowMapper } from "~/presentation/contentEntries/views/Table/abstractions.js";
export { ListEntriesGraphQLFieldSelection } from "~/features/contentEntry/listEntries/abstractions.js";
export type { IListEntriesGraphQLFieldSelection } from "~/features/contentEntry/listEntries/abstractions.js";
export { GetEntryGraphQLFieldSelection } from "~/features/contentEntry/getEntry/abstractions.js";
export type { IGetEntryGraphQLFieldSelection } from "~/features/contentEntry/getEntry/abstractions.js";

// Bulk action trigger — resolves the BulkActionUseCase used to run a (built-in or
// custom) entries bulk action from the Admin UI. Pair with a custom EntriesBulkAction
// on the API side (webiny/api/cms/entry).
export { BulkActionFeature } from "~/features/contentEntry/bulkAction/feature.js";
export { BulkActionUseCase } from "~/features/contentEntry/bulkAction/abstractions.js";
export type { IBulkActionErrors } from "~/features/contentEntry/bulkAction/abstractions.js";

// Content entry errors, with the API's codes. Narrow a failed `Result`'s error with `error.is(code)`.
export {
    EntryNotFoundError,
    EntryValidationError,
    EntryLockedError,
    EntryNotAuthorizedError,
    EntryAlreadyExistsError,
    EntryPersistenceError
} from "~/domain/contentEntry/errors.js";
export type { EntryInvalidField } from "~/domain/contentEntry/errors.js";
