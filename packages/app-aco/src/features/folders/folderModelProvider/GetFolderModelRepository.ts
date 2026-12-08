import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetFolderModelRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetFolderModelGateway } from "./abstractions.js";
import type { FolderModelDto } from "./FolderModelDto.js";

class GetFolderModelRepositoryImpl implements RepositoryAbstraction.Interface {
    private model: FolderModelDto | undefined;

    constructor(private gateway: GetFolderModelGateway.Interface) {
        this.model = undefined;
        makeAutoObservable(this);
    }

    async load(): Promise<Result<void, RepositoryAbstraction.Error>> {
        if (this.hasModel()) {
            return Result.ok();
        }

        let model: FolderModelDto;
        try {
            model = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        runInAction(() => {
            this.model = model;
        });

        return Result.ok();
    }

    getModel() {
        return this.model;
    }

    hasModel() {
        return Boolean(this.model);
    }
}

export const GetFolderModelRepository = RepositoryAbstraction.createImplementation({
    implementation: GetFolderModelRepositoryImpl,
    dependencies: [GetFolderModelGateway]
});
