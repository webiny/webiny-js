import { createAbstraction } from "@webiny/feature/admin";
import type { AiModel } from "~/admin/editor/domain/types.js";
import type { AiTool } from "~/admin/editor/domain/types.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";
import type { NotificationTransport } from "~/admin/editor/domain/types.js";

export type OptionListStatus = "loading" | "ready" | "failed";

export interface OptionList<T> {
    status: OptionListStatus;
    items: T[];
}

export interface IEditorOptionsViewModel {
    stepTypes: OptionList<EditorStepType>;
    automations: OptionList<AutomationDefinition>;
    transports: OptionList<NotificationTransport>;
    aiModels: OptionList<AiModel>;
    aiTools: OptionList<AiTool>;
}

export interface IEditorOptionsPresenter {
    readonly vm: IEditorOptionsViewModel;
    load(): Promise<void>;
    isAiEditable(): boolean;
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
