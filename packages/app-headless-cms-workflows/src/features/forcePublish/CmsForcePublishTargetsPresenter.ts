import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import { ListWorkflowModelsUseCase } from "@webiny/app-workflows/editor/useCases/listWorkflowModels/abstractions.js";
import type { PickerOption } from "@webiny/app-workflows/components/picker/PickerOption.js";
import { CmsForcePublishTargetsPresenter as Abstraction } from "./abstractions.js";
import { ALL_MODELS } from "./abstractions.js";
import type { CmsForcePublishTargetsMode } from "./abstractions.js";

const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 250;

const toModelOption = (id: string, label: string): PickerOption => {
    return {
        id,
        label,
        description: null,
        warning: null,
        muted: false,
        disabled: false,
        icon: null,
        note: null
    };
};

class CmsForcePublishTargetsPresenterImpl implements Abstraction.Interface {
    private mode: CmsForcePublishTargetsMode = "pick";
    private values: string[] = [];
    private models: PickerOption[] = [];
    private failed = false;
    // Every search starts a new one; an older answer is dropped.
    private searchToken = 0;
    private searchTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(
        private listWorkflowModels: ListWorkflowModelsUseCase.Interface,
        private modelsCache: ModelsCache.Interface
    ) {
        makeAutoObservable<
            CmsForcePublishTargetsPresenterImpl,
            | "listWorkflowModels"
            | "modelsCache"
            | "models"
            | "values"
            | "searchToken"
            | "searchTimer"
        >(this, {
            listWorkflowModels: false,
            modelsCache: false,
            models: observableRef,
            values: observableRef,
            searchToken: false,
            searchTimer: false
        });
    }

    get vm(): Abstraction.ViewModel {
        return {
            mode: this.mode,
            options: this.models,
            selected: this.values.map(id => toModelOption(id, this.getModelName(id))),
            values: this.values,
            failed: this.failed
        };
    }

    init(value: string[]): void {
        this.sync(value);
        void this.search("");
    }

    // The value changed outside (a reset when the dialog changes app).
    private sync(value: string[]): void {
        if (value.length === 1 && value[0] === ALL_MODELS) {
            this.mode = "all";
            this.values = [];
            return;
        }
        this.mode = "pick";
        this.values = value;
    }

    chooseAll(): string[] {
        this.mode = "all";
        this.values = [];
        return [ALL_MODELS];
    }

    choosePick(): string[] {
        this.mode = "pick";
        this.values = [];
        return [];
    }

    pick(ids: string[]): string[] {
        this.mode = "pick";
        this.values = ids;
        return ids;
    }

    async search(text: string): Promise<void> {
        if (this.searchTimer !== null) {
            clearTimeout(this.searchTimer);
            this.searchTimer = null;
        }
        if (text === "") {
            await this.load(text);
            return;
        }
        // The search of typed text starts after the debounce.
        this.searchTimer = setTimeout(() => {
            this.searchTimer = null;
            void this.load(text);
        }, SEARCH_DEBOUNCE_MS);
    }

    dispose(): void {
        this.searchToken += 1;
        if (this.searchTimer !== null) {
            clearTimeout(this.searchTimer);
            this.searchTimer = null;
        }
    }

    private async load(text: string): Promise<void> {
        this.searchToken += 1;
        const token = this.searchToken;
        try {
            const page = await this.listWorkflowModels.execute({
                app: "cms",
                search: text,
                hasWorkflow: null,
                limit: PAGE_SIZE,
                after: null
            });
            if (token !== this.searchToken) {
                return;
            }
            this.models = page.rows.map(row => toModelOption(row.modelId, row.name));
            this.failed = false;
        } catch {
            if (token === this.searchToken) {
                this.failed = true;
            }
        }
    }

    // The name from the CMS models cache, then from the loaded page, then the raw id.
    private getModelName(modelId: string): string {
        const cached = this.modelsCache.getItem(item => item.modelId === modelId);
        if (cached !== undefined) {
            return cached.name;
        }
        const loaded = this.models.find(option => option.id === modelId);
        if (loaded !== undefined) {
            return loaded.label;
        }
        return modelId;
    }
}

export const CmsForcePublishTargetsPresenter = Abstraction.createImplementation({
    implementation: CmsForcePublishTargetsPresenterImpl,
    dependencies: [ListWorkflowModelsUseCase, ModelsCache]
});
