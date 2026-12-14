import { createAbstraction } from "@webiny/feature/admin";
import type { PickerOption } from "@webiny/workflows/admin/components/picker/PickerOption.js";

// Every model of the app: what `All models` writes.
export const ALL_MODELS = "*";

export type CmsForcePublishTargetsMode = "all" | "pick";

export interface CmsForcePublishTargetsVm {
    mode: CmsForcePublishTargetsMode;
    // The model search results, as picker options.
    options: PickerOption[];
    // The picked models with their names, for the chips.
    selected: PickerOption[];
    values: string[];
    // The model list could not be loaded.
    failed: boolean;
}

/*
 * The model picker of the CMS force publish row: an `All models` choice that writes `["*"]`, and a
 * multi picker of the models that can have a workflow (singletons are not listed) that writes the
 * picked model ids. Each action answers the value to hand to the dialog.
 */
export interface ICmsForcePublishTargetsPresenter {
    readonly vm: CmsForcePublishTargetsVm;
    // Takes the row's value and loads the first page of models.
    init(value: string[]): void;
    chooseAll(): string[];
    choosePick(): string[];
    pick(ids: string[]): string[];
    search(text: string): Promise<void>;
    dispose(): void;
}

export const CmsForcePublishTargetsPresenter = createAbstraction<ICmsForcePublishTargetsPresenter>(
    "CmsWorkflows/CmsForcePublishTargetsPresenter"
);

export namespace CmsForcePublishTargetsPresenter {
    export type Interface = ICmsForcePublishTargetsPresenter;
    export type ViewModel = CmsForcePublishTargetsVm;
}
