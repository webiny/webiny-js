import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Folder } from "~/domain/folder/Folder.js";
import { LoadFolderHierarchyRepository as RepositoryAbstraction } from "./abstractions.js";
import { LoadFolderHierarchyGateway } from "./abstractions.js";
import type { LoadFolderHierarchyGatewayResponse } from "./abstractions.js";
import { FoldersCache } from "~/features/folders/abstractions.js";
import { LoadedFoldersCache } from "~/features/folders/abstractions.js";
import { FoldersContext } from "~/features/folders/abstractions.js";

class LoadFolderHierarchyRepositoryImpl implements RepositoryAbstraction.Interface {
    private pendingPromises = new Map<string, RepositoryAbstraction.Return>();

    constructor(
        private cache: FoldersCache.Interface,
        private loadedCache: LoadedFoldersCache.Interface,
        private gateway: LoadFolderHierarchyGateway.Interface,
        private foldersContext: FoldersContext.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        // Return pending promise if one exists
        const pendingPromise = this.pendingPromises.get(id);
        if (pendingPromise) {
            return pendingPromise;
        }

        // Create new promise with cleanup and cache it
        const promise = this.loadFolders(id).finally(() => {
            this.pendingPromises.delete(id);
        });

        // Store the promise
        this.pendingPromises.set(id, promise);

        return promise;
    }

    private async loadFolders(id: string): RepositoryAbstraction.Return {
        const existingCache = this.loadedCache.getItem(item => item === id);
        if (existingCache) {
            return Result.ok();
        }

        let response: LoadFolderHierarchyGatewayResponse;
        try {
            response = await this.gateway.execute(this.foldersContext.type, id);
        } catch (error) {
            const gatewayError = GatewayError.from(error);
            return Result.fail(gatewayError);
        }

        const { parents = [], siblings = [] } = response;

        if (parents.length > 0) {
            this.loadedCache.addItems(parents.map(parent => parent.id));
        }

        this.cache.addItems([...parents, ...siblings].map(item => Folder.create(item)));
        return Result.ok();
    }
}

export const LoadFolderHierarchyRepository = RepositoryAbstraction.createImplementation({
    implementation: LoadFolderHierarchyRepositoryImpl,
    dependencies: [FoldersCache, LoadedFoldersCache, LoadFolderHierarchyGateway, FoldersContext]
});
