import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { SelectOptionDto } from "@webiny/admin-ui";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { NotAvailableOption } from "@webiny/navigation-menus/admin/presentation/ListQuery/NotAvailableOption.js";
import type { ModelOption } from "~/admin/domain/ModelOption.js";
import { ModelListDescription } from "~/admin/domain/ModelListDescription.js";
import { ModelOptionsPresenter as Abstraction } from "./abstractions.js";
import type { ModelOptionsVm } from "./abstractions.js";

const NODE_TYPE = "cmsModel";

class ModelOptionsPresenterImpl implements Abstraction.Interface {
    private loading = false;
    private models: ModelOption[] = [];
    private error: string | null = null;
    /** The stored model id the select shows; empty when none is picked. */
    private modelId = "";
    /** Each load and `dispose` takes the next number; an older answer is dropped. */
    private sequence = 0;

    constructor(private readonly describeNodeType: DescribeNodeTypeUseCase.Interface) {
        makeAutoObservable<
            ModelOptionsPresenterImpl,
            "loading" | "models" | "error" | "modelId" | "sequence" | "describeNodeType"
        >(this, {
            vm: computed,
            loading: true,
            models: observableRef,
            error: true,
            modelId: true,
            sequence: false,
            describeNodeType: false
        });
    }

    get vm(): ModelOptionsVm {
        return {
            loading: this.loading,
            models: this.models,
            error: this.error,
            options: this.options(),
            modelName: this.modelName()
        };
    }

    follow(modelId: string): void {
        this.modelId = modelId;
    }

    load(): void {
        void this.describe();
    }

    dispose(): void {
        this.sequence += 1;
        this.loading = false;
    }

    private options(): SelectOptionDto[] {
        const options = this.models.map(model => ({ label: model.name, value: model.modelId }));
        if (this.loading) {
            return options;
        }
        return NotAvailableOption.appendTo(options, this.modelId ? [this.modelId] : []);
    }

    private modelName(): string | null | undefined {
        if (this.loading || this.error) {
            return undefined;
        }
        const model = this.models.find(item => item.modelId === this.modelId);
        return model ? model.name : null;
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
            this.models = ModelListDescription.parse(result.value).models;
        });
    }
}

export const ModelOptionsPresenter = Abstraction.createImplementation({
    implementation: ModelOptionsPresenterImpl,
    dependencies: [DescribeNodeTypeUseCase]
});
