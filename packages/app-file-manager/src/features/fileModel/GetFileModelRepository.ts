import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { FileModelNotFoundError } from "~/domain/fileModel/errors.js";
import { GetFileModelRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetFileModelGateway } from "./abstractions.js";

class GetFileModelRepositoryImpl implements RepositoryAbstraction.Interface {
    private model: CmsModel | undefined;

    constructor(private gateway: GetFileModelGateway.Interface) {
        this.model = undefined;
        makeAutoObservable(this);
    }

    async load(): RepositoryAbstraction.Return {
        if (this.model) {
            return Result.ok(this.model);
        }

        let model: CmsModel | null;
        try {
            model = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!model) {
            return Result.fail(new FileModelNotFoundError());
        }

        const loaded = model;
        runInAction(() => {
            this.model = loaded;
        });

        return Result.ok(loaded);
    }

    getModel() {
        return this.model;
    }

    hasModel() {
        return Boolean(this.model);
    }
}

export const GetFileModelRepository = RepositoryAbstraction.createImplementation({
    implementation: GetFileModelRepositoryImpl,
    dependencies: [GetFileModelGateway]
});
