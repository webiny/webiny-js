import { makeAutoObservable, runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { FileModelNotFoundError } from "~/domain/fileModel/errors.js";
import {
    GetFileModelRepository as RepositoryAbstraction,
    GetFileModelGateway
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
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
