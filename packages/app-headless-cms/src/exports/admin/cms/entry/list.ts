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

// Built-in bulk actions on entries. `…ByIds` runs every entry from the browser, at most 10 at once,
// and returns one `Result` per entry; it doesn't go through the single-entry use cases, so their
// decorators don't run. `…ByQuery` starts a background task on the API for every entry that matches
// `where`/`search` and returns the task id.
export { BulkPublishEntriesByIdsUseCase } from "~/features/contentEntry/bulkPublishEntriesByIds/abstractions.js";
export type { IBulkPublishEntriesByIdsErrors } from "~/features/contentEntry/bulkPublishEntriesByIds/abstractions.js";
export { BulkPublishEntriesByIdsFeature } from "~/features/contentEntry/bulkPublishEntriesByIds/feature.js";
export { BulkUnpublishEntriesByIdsUseCase } from "~/features/contentEntry/bulkUnpublishEntriesByIds/abstractions.js";
export type { IBulkUnpublishEntriesByIdsErrors } from "~/features/contentEntry/bulkUnpublishEntriesByIds/abstractions.js";
export { BulkUnpublishEntriesByIdsFeature } from "~/features/contentEntry/bulkUnpublishEntriesByIds/feature.js";
export { BulkDeleteEntriesByIdsUseCase } from "~/features/contentEntry/bulkDeleteEntriesByIds/abstractions.js";
export type { IBulkDeleteEntriesByIdsErrors } from "~/features/contentEntry/bulkDeleteEntriesByIds/abstractions.js";
export { BulkDeleteEntriesByIdsFeature } from "~/features/contentEntry/bulkDeleteEntriesByIds/feature.js";
export { BulkMoveEntriesByIdsUseCase } from "~/features/contentEntry/bulkMoveEntriesByIds/abstractions.js";
export type { IBulkMoveEntriesByIdsErrors } from "~/features/contentEntry/bulkMoveEntriesByIds/abstractions.js";
export { BulkMoveEntriesByIdsFeature } from "~/features/contentEntry/bulkMoveEntriesByIds/feature.js";
export { BulkPublishEntriesByQueryUseCase } from "~/features/contentEntry/bulkPublishEntriesByQuery/abstractions.js";
export type { IBulkPublishEntriesByQueryErrors } from "~/features/contentEntry/bulkPublishEntriesByQuery/abstractions.js";
export { BulkPublishEntriesByQueryFeature } from "~/features/contentEntry/bulkPublishEntriesByQuery/feature.js";
export { BulkUnpublishEntriesByQueryUseCase } from "~/features/contentEntry/bulkUnpublishEntriesByQuery/abstractions.js";
export type { IBulkUnpublishEntriesByQueryErrors } from "~/features/contentEntry/bulkUnpublishEntriesByQuery/abstractions.js";
export { BulkUnpublishEntriesByQueryFeature } from "~/features/contentEntry/bulkUnpublishEntriesByQuery/feature.js";
export { BulkDeleteEntriesByQueryUseCase } from "~/features/contentEntry/bulkDeleteEntriesByQuery/abstractions.js";
export type { IBulkDeleteEntriesByQueryErrors } from "~/features/contentEntry/bulkDeleteEntriesByQuery/abstractions.js";
export { BulkDeleteEntriesByQueryFeature } from "~/features/contentEntry/bulkDeleteEntriesByQuery/feature.js";
export { BulkMoveEntriesByQueryUseCase } from "~/features/contentEntry/bulkMoveEntriesByQuery/abstractions.js";
export type { IBulkMoveEntriesByQueryErrors } from "~/features/contentEntry/bulkMoveEntriesByQuery/abstractions.js";
export { BulkMoveEntriesByQueryFeature } from "~/features/contentEntry/bulkMoveEntriesByQuery/feature.js";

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
