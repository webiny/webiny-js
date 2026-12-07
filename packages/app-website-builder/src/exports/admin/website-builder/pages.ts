// Headless page use cases, for extensions that list, read, create and delete pages themselves.
// The gateway abstractions are exported so tests can register their own implementations.
export { ListPagesUseCase, ListPagesGateway } from "~/features/pages/listPages/abstractions.js";
export type { IListPagesErrors } from "~/features/pages/listPages/abstractions.js";
export { ListPagesFeature } from "~/features/pages/listPages/feature.js";
export { GetPageUseCase, GetPageGateway } from "~/features/pages/getPage/abstractions.js";
export type { IGetPageErrors } from "~/features/pages/getPage/abstractions.js";
export { GetPageFeature } from "~/features/pages/getPage/feature.js";
export { CreatePageUseCase, CreatePageGateway } from "~/features/pages/createPage/abstractions.js";
export type { ICreatePageErrors } from "~/features/pages/createPage/abstractions.js";
export { CreatePageFeature } from "~/features/pages/createPage/feature.js";
export { DeletePageUseCase, DeletePageGateway } from "~/features/pages/deletePage/abstractions.js";
export type { IDeletePageErrors } from "~/features/pages/deletePage/abstractions.js";
export { DeletePageFeature } from "~/features/pages/deletePage/feature.js";
// The page update the editor's autosave runs, for extensions that decorate it (e.g. to record each
// save elsewhere once it went through).
export { UpdatePageUseCase, UpdatePageGateway } from "~/features/pages/updatePage/abstractions.js";
export type { IUpdatePageErrors } from "~/features/pages/updatePage/abstractions.js";
export { PublishPageUseCase } from "~/features/pages/publishPage/abstractions.js";
export type { IPublishPageErrors } from "~/features/pages/publishPage/abstractions.js";
// Published when publishing a single page fails (editor, page list, revision history); never in bulk.
export { PageAfterPublishFailedEventHandler } from "~/features/pages/publishPage/abstractions.js";
export type { PageAfterPublishFailedEventPayload } from "~/features/pages/publishPage/abstractions.js";
export { PublishPageFeature } from "~/features/pages/publishPage/feature.js";
// Bulk page actions by ids: one `Result` per page, at most 10 in flight. They don't go through the
// single-page use cases, so those use cases' decorators and PageAfterPublishFailedEvent never run.
export { BulkPublishPagesByIdsUseCase } from "~/features/pages/bulkPublishPagesByIds/abstractions.js";
export type { IBulkPublishPagesByIdsErrors } from "~/features/pages/bulkPublishPagesByIds/abstractions.js";
export { BulkPublishPagesByIdsFeature } from "~/features/pages/bulkPublishPagesByIds/feature.js";
export { BulkUnpublishPagesByIdsUseCase } from "~/features/pages/bulkUnpublishPagesByIds/abstractions.js";
export type { IBulkUnpublishPagesByIdsErrors } from "~/features/pages/bulkUnpublishPagesByIds/abstractions.js";
export { BulkUnpublishPagesByIdsFeature } from "~/features/pages/bulkUnpublishPagesByIds/feature.js";
export { BulkDeletePagesByIdsUseCase } from "~/features/pages/bulkDeletePagesByIds/abstractions.js";
export type { IBulkDeletePagesByIdsErrors } from "~/features/pages/bulkDeletePagesByIds/abstractions.js";
export { BulkDeletePagesByIdsFeature } from "~/features/pages/bulkDeletePagesByIds/feature.js";
export { BulkDuplicatePagesByIdsUseCase } from "~/features/pages/bulkDuplicatePagesByIds/abstractions.js";
export type { IBulkDuplicatePagesByIdsErrors } from "~/features/pages/bulkDuplicatePagesByIds/abstractions.js";
export { BulkDuplicatePagesByIdsFeature } from "~/features/pages/bulkDuplicatePagesByIds/feature.js";
export { BulkMovePagesByIdsUseCase } from "~/features/pages/bulkMovePagesByIds/abstractions.js";
export type { IBulkMovePagesByIdsErrors } from "~/features/pages/bulkMovePagesByIds/abstractions.js";
export { BulkMovePagesByIdsFeature } from "~/features/pages/bulkMovePagesByIds/feature.js";
export { SharedPageInfrastructureFeature } from "~/features/pages/shared/feature.js";
export { Page } from "~/domain/Page/Page.js";
export {
    PageNotFoundError,
    PageNotAuthorizedError,
    PageValidationError,
    PagePersistenceError,
    PageNotFoundTrashedError,
    PageTranslationError,
    PageActionCancelledError
} from "~/domain/Page/errors.js";
export type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
export type { PageGqlDto } from "~/features/pages/createPage/PageGqlDto.js";
