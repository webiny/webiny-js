import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { FolderPaths } from "~/admin/domain/FolderPaths.js";
import { ListFolderOptionsGateway } from "./abstractions/index.js";
import { ListFolderOptionsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { SharedReads } from "~/shared/SharedReads.js";

class ListFolderOptionsRepositoryImpl implements RepositoryAbstraction.Interface {
    private readonly reads = new SharedReads();

    constructor(private readonly gateway: ListFolderOptionsGateway.Interface) {}

    async execute(type: string): RepositoryAbstraction.Return {
        try {
            const value = await this.reads.once(type, async () => {
                const paths = await this.gateway.execute(type);
                return FolderPaths.toOptions(paths);
            });
            return Result.ok(value);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListFolderOptionsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListFolderOptionsRepositoryImpl,
    dependencies: [ListFolderOptionsGateway]
});
