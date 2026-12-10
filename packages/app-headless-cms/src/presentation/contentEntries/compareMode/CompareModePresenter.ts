import { computed, makeAutoObservable, reaction, runInAction } from "mobx";
import type { IReactionDisposer } from "mobx";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { FormModel } from "@webiny/app-admin";
import type { CmsContentEntryRevision } from "~/types.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { GetEntryUseCase } from "~/features/contentEntry/getEntry/abstractions.js";
import { CmsFormModelBuilder } from "~/features/formModel/abstractions.js";
import { diffEntryValues } from "~/domain/contentEntry/diff/index.js";
import type { IEntryDiff } from "~/domain/contentEntry/diff/index.js";
import {
    ContentEntryFormModelModifier,
    ContentEntryFormPresenter
} from "~/presentation/contentEntries/form/abstractions.js";
import { RevisionsListPresenter } from "~/presentation/contentEntries/revisionsList/abstractions.js";
import { CompareModePresenter as Abstraction } from "./abstractions.js";

class CompareModePresenterImpl implements Abstraction.Interface {
    private enabled = false;
    private selectedBaselineId: string | null = null;
    private loadingId: string | null = null;
    private error: string | null = null;
    /** Revisions other than the latest draft never change, so a loaded one is kept. */
    private baselineForms = new Map<string, FormModel.Interface>();
    private disposeLoader: IReactionDisposer;

    constructor(
        private formPresenter: ContentEntryFormPresenter.Interface,
        private revisionsPresenter: RevisionsListPresenter.Interface,
        private getEntryUseCase: GetEntryUseCase.Interface,
        private modelContext: CmsModelContext.Interface,
        private cmsFormModelBuilder: CmsFormModelBuilder.Interface,
        private formModelFactory: FormModelFactory.Interface,
        private formModelModifiers: ContentEntryFormModelModifier.Interface[]
    ) {
        makeAutoObservable<
            CompareModePresenterImpl,
            | "formPresenter"
            | "revisionsPresenter"
            | "getEntryUseCase"
            | "modelContext"
            | "cmsFormModelBuilder"
            | "formModelFactory"
            | "formModelModifiers"
            | "disposeLoader"
        >(this, {
            formPresenter: false,
            revisionsPresenter: false,
            getEntryUseCase: false,
            modelContext: false,
            cmsFormModelBuilder: false,
            formModelFactory: false,
            formModelModifiers: false,
            disposeLoader: false,
            vm: computed
        });

        // The baseline loads when compare mode is on and the baseline is known. The default
        // baseline is only known once the revision list is in, which may be after `enable()`.
        this.disposeLoader = reaction(
            () => (this.enabled ? this.baselineId : null),
            revisionId => {
                if (revisionId) {
                    this.loadBaseline(revisionId);
                }
            }
        );
    }

    get vm(): Abstraction.ViewModel {
        const baselineId = this.baselineId;
        const baselineForm = baselineId ? this.baselineForms.get(baselineId) : undefined;

        return {
            available: this.currentRevisionId !== null,
            enabled: this.enabled,
            loading: this.enabled && this.loadingId !== null && this.loadingId === baselineId,
            error: this.enabled ? this.error : null,
            currentRevisionId: this.currentRevisionId,
            baselineRevisionId: baselineId,
            baselineOptions: this.baselineOptions,
            baselineForm: this.enabled && baselineForm ? baselineForm.vm : null,
            diff: this.diff
        };
    }

    enable(): void {
        if (this.currentRevisionId === null) {
            return;
        }
        this.enabled = true;
    }

    disable(): void {
        this.enabled = false;
    }

    toggle(): void {
        if (this.enabled) {
            this.disable();
            return;
        }
        this.enable();
    }

    selectBaseline(revisionId: string): void {
        this.selectedBaselineId = revisionId;
    }

    dispose(): void {
        this.enabled = false;
        this.selectedBaselineId = null;
        this.loadingId = null;
        this.error = null;
        this.baselineForms.clear();
    }

    private get currentRevisionId(): string | null {
        return this.formPresenter.vm.entry?.id ?? null;
    }

    private get baselineOptions(): CmsContentEntryRevision[] {
        const currentId = this.currentRevisionId;
        return this.revisionsPresenter.vm.revisions.filter(revision => revision.id !== currentId);
    }

    /**
     * The picked revision, or by default the published one. When the open revision is the
     * published one, or nothing is published, it is the newest revision older than the open one.
     */
    private get baselineId(): string | null {
        const options = this.baselineOptions;
        if (this.selectedBaselineId && options.some(r => r.id === this.selectedBaselineId)) {
            return this.selectedBaselineId;
        }

        const published = options.find(revision => revision.meta.status === "published");
        if (published) {
            return published.id;
        }

        const currentVersion = this.formPresenter.vm.entry?.meta?.version ?? Infinity;
        const older = options.find(revision => revision.meta.version < currentVersion);
        return older?.id ?? null;
    }

    private get diff(): IEntryDiff | null {
        if (!this.enabled) {
            return null;
        }
        const baselineId = this.baselineId;
        const baselineForm = baselineId ? this.baselineForms.get(baselineId) : undefined;
        const currentForm = this.formPresenter.vm.form;
        if (!baselineForm || !currentForm) {
            return null;
        }
        const model = this.modelContext.getModel();
        return diffEntryValues(model.fields, baselineForm.getData(), currentForm.getData());
    }

    private async loadBaseline(revisionId: string): Promise<void> {
        if (this.baselineForms.has(revisionId) || this.loadingId === revisionId) {
            return;
        }

        this.loadingId = revisionId;
        this.error = null;
        const model = this.modelContext.getModel();
        const result = await this.getEntryUseCase.execute({ model, id: revisionId });

        runInAction(() => {
            if (this.loadingId !== revisionId) {
                // Disposed, or another baseline was picked meanwhile.
                return;
            }
            this.loadingId = null;
            if (result.isFail()) {
                this.error = result.error.message;
                return;
            }
            this.baselineForms.set(revisionId, this.buildForm(result.value.values));
        });
    }

    private buildForm(values: Record<string, unknown>): FormModel.Interface {
        const model = this.modelContext.getModel();
        const form = this.formModelFactory.create(this.cmsFormModelBuilder.build(model));
        for (const modifier of this.formModelModifiers) {
            modifier.modifyForm(form, model);
        }
        form.setData(values);
        form.reset();
        return form;
    }
}

export const CompareModePresenter = Abstraction.createImplementation({
    implementation: CompareModePresenterImpl,
    dependencies: [
        ContentEntryFormPresenter,
        RevisionsListPresenter,
        GetEntryUseCase,
        CmsModelContext,
        CmsFormModelBuilder,
        FormModelFactory,
        [ContentEntryFormModelModifier, { multiple: true }]
    ]
});
