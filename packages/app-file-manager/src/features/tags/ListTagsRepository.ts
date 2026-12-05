import { makeAutoObservable, runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { FmTag } from "../shared/types.js";
import {
    ListTagsRepository as RepositoryAbstraction,
    ListTagsGateway,
    type ListTagsGatewayParams,
    type ListTagsGatewayResult
} from "./abstractions.js";

class ListTagsRepositoryImpl implements RepositoryAbstraction.Interface {
    tags: FmTag[] = [];

    constructor(private gateway: ListTagsGateway.Interface) {
        makeAutoObservable(this);
    }

    async execute(params: ListTagsGatewayParams): RepositoryAbstraction.Return {
        let tags: ListTagsGatewayResult;
        try {
            tags = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        runInAction(() => {
            this.tags = tags;
        });

        return Result.ok(tags);
    }
}

export const ListTagsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListTagsRepositoryImpl,
    dependencies: [ListTagsGateway]
});
