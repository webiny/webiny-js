import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { runInAction } from "mobx";
import { GetModelUseCase } from "~/features/model/getModel/abstractions.js";
import { GetEntryUseCase } from "~/features/contentEntry/getEntry/abstractions.js";
import type { CmsReferenceValue } from "~/features/contentEntry/refTypes.js";
import { LivePreviewPresenter as Abstraction } from "./abstractions.js";
import { type ILivePreviewPresenter } from "./abstractions.js";
import { type PreviewComponent } from "./abstractions.js";
import type { RefValuesMap } from "./resolvePreviewUrl.js";

class LivePreviewPresenterImpl implements ILivePreviewPresenter {
    private components: PreviewComponent[] = [];
    private refValues: RefValuesMap = {};
    private requestedRefs = new Set<string>();

    constructor(
        private readonly getModelUseCase: GetModelUseCase.Interface,
        private readonly getEntryUseCase: GetEntryUseCase.Interface
    ) {
        makeAutoObservable<
            LivePreviewPresenterImpl,
            "getModelUseCase" | "getEntryUseCase" | "requestedRefs"
        >(this, {
            vm: computed,
            getModelUseCase: false,
            getEntryUseCase: false,
            requestedRefs: false
        });
    }

    get vm() {
        return {
            components: this.components,
            refValues: this.refValues
        };
    }

    addComponent(component: PreviewComponent): void {
        const exists = this.components.some(c => c.name === component.name);
        if (exists) {
            this.components = this.components.map(c => (c.name === component.name ? component : c));
        } else {
            this.components = [...this.components, component];
        }
    }

    clearComponents(): void {
        this.components = [];
    }

    loadRefValues(refs: CmsReferenceValue[]): void {
        for (const ref of refs) {
            if (this.requestedRefs.has(ref.id)) {
                continue;
            }
            this.requestedRefs.add(ref.id);
            void this.loadRef(ref);
        }
    }

    private async loadRef(ref: CmsReferenceValue): Promise<void> {
        const modelResult = await this.getModelUseCase.execute({ modelId: ref.modelId });
        if (modelResult.isFail()) {
            this.markRefFailed(ref);
            return;
        }

        const result = await this.getEntryUseCase.execute({
            model: modelResult.value,
            id: ref.id
        });
        if (result.isFail()) {
            this.markRefFailed(ref);
            return;
        }

        const entry = result.value;
        runInAction(() => {
            this.refValues = { ...this.refValues, [ref.id]: entry.values ?? {} };
        });
    }

    private markRefFailed(ref: CmsReferenceValue): void {
        runInAction(() => {
            this.refValues = { ...this.refValues, [ref.id]: null };
        });
    }
}

export const LivePreviewPresenter = Abstraction.createImplementation({
    implementation: LivePreviewPresenterImpl,
    dependencies: [GetModelUseCase, GetEntryUseCase]
});
