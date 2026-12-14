// The File Manager's gateways and uploader, for extensions that decorate them (e.g. to scope every
// file to a tenant's own part of the library) and for tests that register their own implementations.
export { ListFilesGateway } from "~/features/listFiles/abstractions.js";
export type {
    ListFilesGatewayParams,
    ListFilesGatewayResult
} from "~/features/listFiles/abstractions.js";
export { ListTagsGateway } from "~/features/tags/abstractions.js";
export type { ListTagsGatewayParams, ListTagsGatewayResult } from "~/features/tags/abstractions.js";
export { UpdateFileGateway } from "~/features/updateFile/abstractions.js";
export type { UpdateFileGatewayParams } from "~/features/updateFile/abstractions.js";
export { FileUploader } from "~/features/fileUploader/abstractions.js";
export type {
    UploadFileData,
    BatchUploadOptions,
    FileUploaderViewModel
} from "~/features/fileUploader/abstractions.js";
export type { FmFile, FmTag } from "~/features/shared/types.js";
// Bulk file actions by ids: one `Result` per file, at most 10 in flight. They don't go through the
// single-file use cases, so those use cases' decorators never run.
export { BulkDeleteFilesByIdsUseCase } from "~/features/bulkDeleteFilesByIds/abstractions.js";
export type { IBulkDeleteFilesByIdsErrors } from "~/features/bulkDeleteFilesByIds/abstractions.js";
export { BulkDeleteFilesByIdsFeature } from "~/features/bulkDeleteFilesByIds/feature.js";
export { BulkMoveFilesByIdsUseCase } from "~/features/bulkMoveFilesByIds/abstractions.js";
export type { IBulkMoveFilesByIdsErrors } from "~/features/bulkMoveFilesByIds/abstractions.js";
export { BulkMoveFilesByIdsFeature } from "~/features/bulkMoveFilesByIds/feature.js";
