import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { FmTag } from "../shared/types.js";
import { ListTagsRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListTagsGateway } from "./abstractions.js";
import { type ListTagsGatewayParams } from "./abstractions.js";
import { type ListTagsGatewayResult } from "./abstractions.js";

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
            return Result.fail(DomainError.from(error));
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
