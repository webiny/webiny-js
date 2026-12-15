import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { Result } from "@webiny/feature/admin";
import type { AiModel } from "~/admin/editor/domain/types.js";
import type { AiTool } from "~/admin/editor/domain/types.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";
import type { NotificationTransport } from "~/admin/editor/domain/types.js";
import { StepType } from "~/admin/domain/workflow/StepType.js";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { ListAiModelsUseCase } from "~/admin/config/useCases/listAiModels/abstractions.js";
import { ListAiToolsUseCase } from "~/admin/config/useCases/listAiTools/abstractions.js";
import { ListAutomationDefinitionsUseCase } from "~/admin/config/useCases/listAutomationDefinitions/abstractions.js";
import { ListNotificationTransportsUseCase } from "~/admin/config/useCases/listNotificationTransports/abstractions.js";
import { ListStepTypesUseCase } from "~/admin/config/useCases/listStepTypes/abstractions.js";
import { EditorOptionsPresenter as Abstraction } from "./abstractions.js";
import type { IEditorOptionsViewModel } from "./abstractions.js";
import type { OptionList } from "./abstractions.js";
import { EditorOptionList } from "./EditorOptionList.js";

class EditorOptionsPresenterImpl implements Abstraction.Interface {
    private stepTypes: OptionList<EditorStepType> = EditorOptionList.create("loading");
    private automations: OptionList<AutomationDefinition> = EditorOptionList.create("loading");
    private transports: OptionList<NotificationTransport> = EditorOptionList.create("loading");
    private aiModels: OptionList<AiModel> = EditorOptionList.create("loading");
    private aiTools: OptionList<AiTool> = EditorOptionList.create("loading");
    // Every load and dispose starts a new generation and an older response is ignored.
    private optionsToken = 0;

    constructor(
        private listStepTypesUseCase: ListStepTypesUseCase.Interface,
        private listAutomationDefinitionsUseCase: ListAutomationDefinitionsUseCase.Interface,
        private listNotificationTransportsUseCase: ListNotificationTransportsUseCase.Interface,
        private listAiModelsUseCase: ListAiModelsUseCase.Interface,
        private listAiToolsUseCase: ListAiToolsUseCase.Interface
    ) {
        makeAutoObservable<
            EditorOptionsPresenterImpl,
            | "listStepTypesUseCase"
            | "listAutomationDefinitionsUseCase"
            | "listNotificationTransportsUseCase"
            | "listAiModelsUseCase"
            | "listAiToolsUseCase"
            | "stepTypes"
            | "automations"
            | "transports"
            | "aiModels"
            | "aiTools"
            | "optionsToken"
        >(this, {
            listStepTypesUseCase: false,
            listAutomationDefinitionsUseCase: false,
            listNotificationTransportsUseCase: false,
            listAiModelsUseCase: false,
            listAiToolsUseCase: false,
            stepTypes: observableRef,
            automations: observableRef,
            transports: observableRef,
            aiModels: observableRef,
            aiTools: observableRef,
            optionsToken: false
        });
    }

    get vm(): IEditorOptionsViewModel {
        return {
            stepTypes: this.stepTypes,
            automations: this.automations,
            transports: this.transports,
            aiModels: this.aiModels,
            aiTools: this.aiTools
        };
    }

    async load(): Promise<void> {
        const token = this.beginLoad();
        const [types, automations, transports] = await Promise.all([
            this.listStepTypesUseCase.execute(),
            this.listAutomationDefinitionsUseCase.execute(),
            this.listNotificationTransportsUseCase.execute()
        ]);
        if (token !== this.optionsToken) {
            return;
        }
        this.applyCoreOptions(types, automations, transports);

        // The AI lists exist only with the AI editor (R275); without it they are not requested.
        if (!this.isAiEditable()) {
            this.applyAiNotRequested();
            return;
        }
        const [models, tools] = await Promise.all([
            this.listAiModelsUseCase.execute(),
            this.listAiToolsUseCase.execute()
        ]);
        if (token !== this.optionsToken) {
            return;
        }
        this.applyAiOptions(models, tools);
    }

    isAiEditable(): boolean {
        return StepType.from(AI_STEP_TYPE, this.stepTypes.items).isEditable();
    }

    isReviewAvailable(): boolean {
        return StepType.from(REVIEW_STEP_TYPE, this.stepTypes.items).isAvailable();
    }

    dispose(): void {
        this.optionsToken += 1;
        this.resetLists();
    }

    private beginLoad(): number {
        this.optionsToken += 1;
        this.resetLists();
        return this.optionsToken;
    }

    private resetLists(): void {
        this.stepTypes = EditorOptionList.create("loading");
        this.automations = EditorOptionList.create("loading");
        this.transports = EditorOptionList.create("loading");
        this.aiModels = EditorOptionList.create("loading");
        this.aiTools = EditorOptionList.create("loading");
    }

    private applyCoreOptions(
        types: Result<EditorStepType[], unknown>,
        automations: Result<AutomationDefinition[], unknown>,
        transports: Result<NotificationTransport[], unknown>
    ): void {
        this.stepTypes = EditorOptionList.fromResult(types);
        this.automations = EditorOptionList.fromResult(automations);
        this.transports = EditorOptionList.fromResult(transports);
    }

    private applyAiNotRequested(): void {
        this.aiModels = EditorOptionList.create("ready");
        this.aiTools = EditorOptionList.create("ready");
    }

    private applyAiOptions(
        models: Result<AiModel[], unknown>,
        tools: Result<AiTool[], unknown>
    ): void {
        this.aiModels = EditorOptionList.fromResult(models);
        this.aiTools = EditorOptionList.fromResult(tools);
    }
}

export const EditorOptionsPresenter = Abstraction.createImplementation({
    implementation: EditorOptionsPresenterImpl,
    dependencies: [
        ListStepTypesUseCase,
        ListAutomationDefinitionsUseCase,
        ListNotificationTransportsUseCase,
        ListAiModelsUseCase,
        ListAiToolsUseCase
    ]
});
