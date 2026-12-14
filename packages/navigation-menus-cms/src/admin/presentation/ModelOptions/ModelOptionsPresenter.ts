import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions.js";
import type { ModelOption } from "~/admin/domain/ModelOption.js";
import { parseModelListDescription } from "~/admin/domain/parseModelListDescription.js";
import { ModelOptionsPresenter as Abstraction } from "./abstractions.js";
import type { IModelOptionsPresenter } from "./abstractions.js";
import type { ModelOptionsVm } from "./abstractions.js";

const NODE_TYPE = "cmsModel";

class ModelOptionsPresenterImpl implements IModelOptionsPresenter {
    private loading = false;
    private models: ModelOption[] = [];
    private error: string | null = null;
    /** Each load and `dispose` takes the next number; an older answer is dropped. */
    private sequence = 0;

    constructor(private readonly describeNodeType: DescribeNodeTypeUseCase.Interface) {
        makeAutoObservable<
            ModelOptionsPresenterImpl,
            "loading" | "models" | "error" | "sequence" | "describeNodeType"
        >(this, {
            vm: computed,
            loading: true,
            models: observableRef,
            error: true,
            sequence: false,
            describeNodeType: false
        });
    }

    get vm(): ModelOptionsVm {
        return { loading: this.loading, models: this.models, error: this.error };
    }

    load(): void {
        void this.describe();
    }

    dispose(): void {
        this.sequence += 1;
        this.loading = false;
    }

    private async describe(): Promise<void> {
        this.sequence += 1;
        const sequence = this.sequence;
        this.loading = true;
        const result = await this.describeNodeType.execute(NODE_TYPE);
        if (sequence !== this.sequence) {
            return;
        }
        runInAction(() => {
            this.loading = false;
            if (result.isFail()) {
                this.error = result.error.message;
                this.models = [];
                return;
            }
            this.error = null;
            this.models = parseModelListDescription(result.value).models;
        });
    }
}

export const ModelOptionsPresenter = Abstraction.createImplementation({
    implementation: ModelOptionsPresenterImpl,
    dependencies: [DescribeNodeTypeUseCase]
});
