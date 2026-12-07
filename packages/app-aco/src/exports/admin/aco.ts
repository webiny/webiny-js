// Headless folder use cases. `FoldersFeature` registers them for one folder type (its context), in a
// container of the caller's choosing. The gateway abstractions are exported so tests can register
// their own implementations. The errors interfaces are exported so an extension can add its own
// errors to a use case's `Error` with module augmentation.
export { FoldersFeature } from "~/features/folders/feature.js";
export { FoldersCache } from "~/features/folders/abstractions.js";
export {
    ListFoldersUseCase,
    ListFoldersGateway
} from "~/features/folders/listFolders/abstractions.js";
export type { IListFoldersErrors } from "~/features/folders/listFolders/abstractions.js";
export {
    CreateFolderUseCase,
    CreateFolderGateway
} from "~/features/folders/createFolder/abstractions.js";
export type { ICreateFolderErrors } from "~/features/folders/createFolder/abstractions.js";
export {
    DeleteFolderUseCase,
    DeleteFolderGateway
} from "~/features/folders/deleteFolder/abstractions.js";
export type { IDeleteFolderErrors } from "~/features/folders/deleteFolder/abstractions.js";
export {
    FolderNotFoundError,
    FolderNotAuthorizedError,
    FolderValidationError,
    FolderNotEmptyError,
    FolderCannotMoveToNewParentError,
    FolderPersistenceError
} from "~/domain/folder/errors.js";
export type { Folder } from "~/domain/folder/Folder.js";
export type { FolderDto } from "~/domain/folder/FolderDto.js";
