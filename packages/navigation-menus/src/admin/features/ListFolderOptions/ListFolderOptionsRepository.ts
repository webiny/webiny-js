import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { FolderOption } from "~/admin/domain/FolderOption.js";
import { FolderPaths } from "~/admin/domain/FolderPaths.js";
import { ListFolderOptionsGateway } from "./abstractions/index.js";
import { ListFolderOptionsRepository as RepositoryAbstraction } from "./abstractions/index.js";

/**
 * Registered in the editor's child container (`MenuEditorPresenterFeature`), so the folders of a
 * `type` are read once for one editor visit. A failed read is not kept, so the next call tries
 * again; concurrent calls for the same type share one read.
 */
class ListFolderOptionsRepositoryImpl implements RepositoryAbstraction.Interface {
    private readonly cached = new Map<string, FolderOption[]>();
    private readonly pending = new Map<string, RepositoryAbstraction.Return>();

    constructor(private readonly gateway: ListFolderOptionsGateway.Interface) {}

    async execute(type: string): RepositoryAbstraction.Return {
        const cached = this.cached.get(type);
        if (cached) {
            return Result.ok(cached);
        }

        let pending = this.pending.get(type);
        if (!pending) {
            pending = this.load(type);
            this.pending.set(type, pending);
        }
        const result = await pending;
        this.pending.delete(type);
        return result;
    }

    private async load(type: string): RepositoryAbstraction.Return {
        let options: FolderOption[];
        try {
            const paths = await this.gateway.execute(type);
            options = FolderPaths.toOptions(paths);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cached.set(type, options);
        return Result.ok(options);
    }
}

export const ListFolderOptionsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListFolderOptionsRepositoryImpl,
    dependencies: [ListFolderOptionsGateway]
});
