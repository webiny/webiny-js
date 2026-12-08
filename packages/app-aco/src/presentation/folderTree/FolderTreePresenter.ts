import { makeAutoObservable } from "mobx";
import { reaction } from "mobx";
import { runInAction } from "mobx";
import { StringFormatter } from "@webiny/app-admin/features/stringFormatter/abstractions.js";
import { FolderTreePresenter as Abstraction } from "./abstractions.js";
import { type IFolderTreeNode } from "./abstractions.js";
import { type IFolderTreeViewModel } from "./abstractions.js";
import { type IFolderOperationState } from "./abstractions.js";
import { ROOT_FOLDER } from "~/constants.js";
import { FoldersCache } from "~/features/folders/abstractions.js";
import { FoldersContext } from "~/features/folders/abstractions.js";
import { ListFoldersUseCase } from "~/features/folders/listFolders/abstractions.js";
import { ListFoldersByParentIdsUseCase } from "~/features/folders/listFoldersByParentIds/abstractions.js";
import { CreateFolderUseCase } from "~/features/folders/createFolder/abstractions.js";
import { UpdateFolderUseCase } from "~/features/folders/updateFolder/abstractions.js";
import { DeleteFolderUseCase } from "~/features/folders/deleteFolder/abstractions.js";
import { GetFolderAncestorsUseCase } from "~/features/folders/getFolderAncestors/abstractions.js";
import { GetFolderLevelPermissionUseCase } from "~/features/folders/getFolderLevelPermission/abstractions.js";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import type { Folder } from "~/domain/folder/Folder.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import { FolderDtoMapper } from "~/domain/folder/FolderDtoMapper.js";

type FolderChangeCallback = (folderId: string | null) => void;

class FolderTreePresenterImpl implements Abstraction.Interface {
    private currentFolderId: string | null = null;
    private loading = false;
    private _loadingNodeIds: string[] = [];
    private operation: IFolderOperationState = { active: false, mode: null };
    private callbacks: Set<FolderChangeCallback> = new Set();
    private disposed = false;

    private previousFolders: Folder[] = [];

    constructor(
        private foldersContext: FoldersContext.Interface,
        private foldersCache: FoldersCache.Interface,
        private listFoldersUseCase: ListFoldersUseCase.Interface,
        private listFoldersByParentIdsUseCase: ListFoldersByParentIdsUseCase.Interface,
        private createFolderUseCase: CreateFolderUseCase.Interface,
        private updateFolderUseCase: UpdateFolderUseCase.Interface,
        private deleteFolderUseCase: DeleteFolderUseCase.Interface,
        private getFolderAncestorsUseCase: GetFolderAncestorsUseCase.Interface,
        private getFolderLevelPermissionUseCase: GetFolderLevelPermissionUseCase.Interface,
        private formModelFactory: FormModelFactory.Interface,
        private stringFormatter: StringFormatter.Interface,
        private notifications: Notifications.Interface
    ) {
        makeAutoObservable<FolderTreePresenterImpl, "callbacks" | "previousFolders">(
            this,
            { callbacks: false, previousFolders: false },
            { autoBind: true }
        );

        reaction(
            () => this.currentFolderId,
            folderId => {
                if (!this.disposed) {
                    this.callbacks.forEach(cb => cb(folderId));
                }
            }
        );

        reaction(
            () => ({
                folders: this.foldersCache.getItems(),
                currentFolderId: this.currentFolderId
            }),
            ({ folders, currentFolderId }) => {
                if (currentFolderId !== null) {
                    const stillExists = folders.some(f => f.id === currentFolderId);
                    // Skip when folders is empty *and* a reload is in flight — the cache is
                    // cleared before being repopulated, so this is a transient state, not a
                    // real "all folders were removed" event.
                    const isTransientReloadClear = folders.length === 0 && this.loading;
                    if (!stillExists && !isTransientReloadClear) {
                        const resolvedId = this.resolveValidFolderId(
                            currentFolderId,
                            this.previousFolders
                        );
                        this.selectFolder(resolvedId);
                    }
                }

                this.previousFolders = folders;
            },
            { fireImmediately: true }
        );

        void this.loadFolders();
    }

    get vm(): IFolderTreeViewModel {
        const tree = this.buildTree();
        const allFolders = this.foldersCache.getItems();
        const currentNode = this.findNode(this.currentFolderId, tree);
        const currentFolder = this.findFolder(this.currentFolderId);
        const childNodes = currentNode
            ? currentNode.children
            : tree.filter(n => n.id !== ROOT_FOLDER);
        return {
            folders: allFolders.map(f => FolderDtoMapper.toDTO(f)),
            tree,
            currentFolderId: this.currentFolderId,
            currentFolder: currentFolder ? FolderDtoMapper.toDTO(currentFolder) : null,
            isRootFolder: this.currentFolderId === null,
            currentFolderTitle: currentNode?.name ?? "All Files",
            childFolders: childNodes
                .map(n => {
                    const folder = allFolders.find(f => f.id === n.id);
                    return folder ? FolderDtoMapper.toDTO(folder) : null;
                })
                .filter((f): f is FolderDto => f !== null),
            loading: this.loading,
            loadingNodeIds: this._loadingNodeIds,
            operation: this.operation
        };
    }

    selectFolder(folderId: string | null): void {
        const normalized = folderId === ROOT_FOLDER ? null : folderId;
        this.currentFolderId = normalized;
        if (normalized) {
            void this.loadChildFolders([normalized]);
        }
    }

    onFolderChange(callback: FolderChangeCallback): () => void {
        this.callbacks.add(callback);
        return () => {
            this.callbacks.delete(callback);
        };
    }

    async loadChildFolders(parentIds: string[]): Promise<void> {
        const fetchableIds = parentIds.filter(id => id !== ROOT_FOLDER && id !== "0");
        if (fetchableIds.length === 0) {
            return;
        }

        runInAction(() => {
            this._loadingNodeIds = fetchableIds;
        });

        const result = await this.listFoldersByParentIdsUseCase.execute(fetchableIds);

        runInAction(() => {
            this._loadingNodeIds = [];
        });

        if (result.isFail()) {
            this.showError(result.error.message);
        }
    }

    async moveFolder(folderId: string, targetParentId: string | null): Promise<void> {
        const folders = this.foldersCache.getItems();
        const folder = folders.find(f => f.id === folderId);
        if (!folder) {
            return;
        }

        const result = await this.updateFolderUseCase.execute({
            id: folderId,
            title: folder.title,
            slug: folder.slug,
            type: this.foldersContext.type,
            parentId: targetParentId,
            permissions: folder.permissions
        });

        if (result.isFail()) {
            this.showError(result.error.message);
            return;
        }

        await this.loadFolders();
    }

    canManageStructure(folderId: string): boolean {
        return this.getFolderLevelPermissionUseCase.execute(folderId, "canManageStructure");
    }

    getAncestorIds(folderId: string): string[] {
        return this.getFolderAncestorsUseCase.execute(folderId).map(f => f.id);
    }

    createFolder(parentFolderId?: string): void {
        const form = this.formModelFactory.create({
            fields: fields => ({
                title: fields.text().label("Title").required("Title is required").autoFocus(),
                slug: fields
                    .text()
                    .label("Slug")
                    .required("Slug is required")
                    .computedUntilDirty(({ form }) => {
                        const title = form.field("title").getValue();
                        return this.stringFormatter.slugify(String(title ?? ""));
                    }),
                parentId: fields
                    .text()
                    .label("Parent folder")
                    .renderer("folderTree" as any)
            }),
            layout: layout => [layout.row("title"), layout.row("slug"), layout.row("parentId")]
        });

        form.setData({ parentId: parentFolderId ?? null });

        this.operation = {
            active: true,
            mode: "create",
            parentFolderId,
            form
        };
    }

    editFolder(folderId: string): void {
        const folders = this.foldersCache.getItems();
        const folder = folders.find(f => f.id === folderId);
        if (!folder) {
            return;
        }

        const form = this.formModelFactory.create({
            fields: fields => ({
                title: fields.text().label("Name").required("Name is required").autoFocus(),
                slug: fields
                    .text()
                    .label("Slug")
                    .required("Slug is required")
                    .computedUntilDirty(({ form }) => {
                        const title = form.field("title").getValue();
                        return this.stringFormatter.slugify(String(title ?? ""));
                    })
            }),
            layout: layout => [layout.row("title"), layout.row("slug")]
        });

        form.setData({ title: folder.title, slug: folder.slug });

        this.operation = {
            active: true,
            mode: "edit",
            folderId,
            form
        };
    }

    async submitOperation(): Promise<boolean> {
        const { mode, form, parentFolderId, folderId } = this.operation;
        if (!form || !mode) {
            return false;
        }

        const data = await form.submit<{ title: string; slug: string; parentId?: string | null }>();
        if (!data) {
            return false;
        }

        if (mode === "create") {
            const result = await this.createFolderUseCase.execute({
                title: data.title,
                slug: data.slug,
                type: this.foldersContext.type,
                parentId: data.parentId ?? parentFolderId ?? null,
                permissions: []
            });

            // The dialog stays open, so the user can correct the data and try again.
            if (result.isFail()) {
                this.showError(result.error.message);
                return false;
            }
        } else if (mode === "edit" && folderId) {
            const folders = this.foldersCache.getItems();
            const folder = folders.find(f => f.id === folderId);

            const result = await this.updateFolderUseCase.execute({
                id: folderId,
                title: data.title,
                slug: data.slug,
                type: this.foldersContext.type,
                parentId: folder?.parentId ?? null,
                permissions: folder?.permissions ?? []
            });

            if (result.isFail()) {
                this.showError(result.error.message);
                return false;
            }
        }

        runInAction(() => {
            this.operation = { active: false, mode: null };
        });

        return true;
    }

    async deleteFolder(folderId: string): Promise<void> {
        this.operation = {
            active: true,
            mode: "delete",
            folderId
        };

        const result = await this.deleteFolderUseCase.execute(folderId);

        // The dialog stays open, so the user can cancel it.
        if (result.isFail()) {
            this.showError(result.error.message);
            return;
        }

        runInAction(() => {
            this.foldersCache.removeItems(f => f.id === folderId);
            this.operation = { active: false, mode: null };
        });
    }

    cancelOperation(): void {
        this.operation = { active: false, mode: null };
    }

    private async loadFolders(): Promise<void> {
        runInAction(() => {
            this.loading = true;
        });

        const result = await this.listFoldersUseCase.execute();

        runInAction(() => {
            this.loading = false;
        });

        if (result.isFail()) {
            this.showError(result.error.message);
        }
    }

    private showError(message: string): void {
        this.notifications.error({ title: message });
    }

    private resolveValidFolderId(
        folderId: string | null,
        previousFolders: Folder[]
    ): string | null {
        let candidateId = folderId;
        const visited = new Set<string>();

        while (candidateId !== null) {
            if (visited.has(candidateId)) {
                return null;
            }
            visited.add(candidateId);

            if (this.foldersCache.getItem(f => f.id === candidateId)) {
                return candidateId;
            }

            const prev = previousFolders.find(f => f.id === candidateId);
            candidateId = prev?.parentId ?? null;
        }

        return null;
    }

    private buildTree(): IFolderTreeNode[] {
        const folders = this.foldersCache.getItems();
        return this.buildTreeFromFolders(folders);
    }

    private buildTreeFromFolders(folders: Folder[]): IFolderTreeNode[] {
        const nodeMap = new Map<string, IFolderTreeNode>();

        for (const folder of folders) {
            nodeMap.set(folder.id, {
                id: folder.id,
                name: folder.title,
                slug: folder.slug,
                parentId: folder.parentId,
                children: [],
                hasNonInheritedPermissions: folder.hasNonInheritedPermissions ?? false,
                canManagePermissions: folder.canManagePermissions ?? false,
                canManageStructure: folder.canManageStructure ?? true
            });
        }

        const roots: IFolderTreeNode[] = [];
        for (const folder of folders) {
            const node = nodeMap.get(folder.id)!;
            if (folder.parentId && nodeMap.has(folder.parentId)) {
                nodeMap.get(folder.parentId)!.children.push(node);
            } else {
                roots.push(node);
            }
        }

        return roots;
    }

    private findFolder(folderId: string | null): Folder | null {
        if (!folderId) {
            return null;
        }

        return this.foldersCache.getItem(f => f.id === folderId) ?? null;
    }

    private findNode(folderId: string | null, nodes: IFolderTreeNode[]): IFolderTreeNode | null {
        if (folderId === null) {
            return null;
        }

        for (const node of nodes) {
            if (node.id === folderId) {
                return node;
            }
            const found = this.findNode(folderId, node.children);
            if (found) {
                return found;
            }
        }

        return null;
    }
}

export const FolderTreePresenter = Abstraction.createImplementation({
    implementation: FolderTreePresenterImpl,
    dependencies: [
        FoldersContext,
        FoldersCache,
        ListFoldersUseCase,
        ListFoldersByParentIdsUseCase,
        CreateFolderUseCase,
        UpdateFolderUseCase,
        DeleteFolderUseCase,
        GetFolderAncestorsUseCase,
        GetFolderLevelPermissionUseCase,
        FormModelFactory,
        StringFormatter,
        Notifications
    ]
});
