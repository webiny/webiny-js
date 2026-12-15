import { createAbstraction } from "@webiny/feature/admin";
import type { AiModel } from "~/admin/editor/domain/types.js";
import type { AiTool } from "~/admin/editor/domain/types.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";
import type { NotificationTransport } from "~/admin/editor/domain/types.js";

export type OptionListStatus = "loading" | "ready" | "failed";

// One lookup list and where it stands, so an empty list is never shown as a failure (R284).
export interface OptionList<T> {
    status: OptionListStatus;
    items: T[];
}

/*
 * Domain data the step drawer's forms are built from. A list that was not requested (the AI lists
 * without the AI editor) is `ready` with no items.
 */
export interface IEditorOptionsViewModel {
    stepTypes: OptionList<EditorStepType>;
    automations: OptionList<AutomationDefinition>;
    transports: OptionList<NotificationTransport>;
    aiModels: OptionList<AiModel>;
    aiTools: OptionList<AiTool>;
}

export interface IEditorOptionsPresenter {
    readonly vm: IEditorOptionsViewModel;
    // Loads every list again; a response of an older load is ignored.
    load(): Promise<void>;
    // The AI editor step type is available and editable (R275).
    isAiEditable(): boolean;
    // The People step type is available: teams are on (R290).
    isReviewAvailable(): boolean;
    dispose(): void;
}

export const EditorOptionsPresenter = createAbstraction<IEditorOptionsPresenter>(
    "Workflows/EditorOptionsPresenter"
);

export namespace EditorOptionsPresenter {
    export type Interface = IEditorOptionsPresenter;
    export type ViewModel = IEditorOptionsViewModel;
}
