import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import type { ILoadingRepository } from "@webiny/app-utils";
import { createAbstraction } from "@webiny/feature/admin";
import { Folder } from "~/domain/folder/Folder.js";
import { IListCache } from "./cache/index.js";
import { LoadedCache } from "./cache/index.js";

export type FolderPermissionName =
    | "canManagePermissions"
    | "canManageStructure"
    | "canManageContent";

export interface IFolderModelProvider {
    getModel(): Promise<CmsModel>;
    getGraphQLSelection(): Promise<string>;
}
export const FolderModelProvider = createAbstraction<IFolderModelProvider>("FolderModel");
export namespace FolderModelProvider {
    export type Interface = IFolderModelProvider;
}

export interface IFoldersContext {
    type: string;
}

export const FoldersContext = createAbstraction<IFoldersContext>("FoldersContext");

export namespace FoldersContext {
    export type Interface = IFoldersContext;
}

export const FoldersCache = createAbstraction<IListCache<Folder>>("FoldersCache");
export namespace FoldersCache {
    export type Interface = IListCache<Folder>;
}

export const LoadedFoldersCache = createAbstraction<LoadedCache>("LoadedFoldersCache");
export namespace LoadedFoldersCache {
    export type Interface = LoadedCache;
}

export const FoldersLoadingRepository = createAbstraction<ILoadingRepository>(
    "FoldersLoadingRepository"
);

export namespace FoldersLoadingRepository {
    export type Interface = ILoadingRepository;
}
