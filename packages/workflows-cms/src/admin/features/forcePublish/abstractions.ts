import { createAbstraction } from "@webiny/feature/admin";
import type { PickerOption } from "@webiny/workflows/admin/components/picker/PickerOption.js";

export const ALL_MODELS = "*";

export type CmsForcePublishTargetsMode = "all" | "pick";

export interface CmsForcePublishTargetsVm {
    mode: CmsForcePublishTargetsMode;
    options: PickerOption[];
    selected: PickerOption[];
    values: string[];
    failed: boolean;
}

export interface ICmsForcePublishTargetsPresenter {
    readonly vm: CmsForcePublishTargetsVm;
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
