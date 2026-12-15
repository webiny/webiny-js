import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { StepType } from "~/admin/domain/workflow/StepType.js";
import type { EditorOptionsPresenter } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import type { IEditorOptionsViewModel } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { createEditorOptions } from "./createEditorOptions.js";

// The option lists with a settable `vm` and a mocked `load`, for the step drawer's tests.
export class FakeEditorOptionsPresenter implements EditorOptionsPresenter.Interface {
    vm: IEditorOptionsViewModel;
    load: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);
    dispose: Mock<() => void> = vi.fn();

    constructor(vm: IEditorOptionsViewModel = createEditorOptions()) {
        this.vm = vm;
        makeAutoObservable(this, { vm: observableRef, load: false, dispose: false });
    }

    isAiEditable(): boolean {
        return StepType.from(AI_STEP_TYPE, this.vm.stepTypes.items).isEditable();
    }

    isReviewAvailable(): boolean {
        return StepType.from(REVIEW_STEP_TYPE, this.vm.stepTypes.items).isAvailable();
    }

    setVm(vm: IEditorOptionsViewModel): void {
        this.vm = vm;
    }
}
