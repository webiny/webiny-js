import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { vi } from "vitest";
import type { Mock } from "vitest";
import type { StepDrawerPresenter } from "~/admin/editor/presentation/stepDrawer/abstractions.js";
import { createStepDrawerVm } from "./createStepDrawerVm.js";

// The step drawer's view model, settable, with mocked commands: for the field renderers' tests.
export class FakeStepDrawerPresenter implements StepDrawerPresenter.Interface {
    vm: StepDrawerPresenter.ViewModel;
    open: Mock<(stepId: string) => void> = vi.fn();
    done: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);
    dismiss: Mock<() => void> = vi.fn();
    close: Mock<() => void> = vi.fn();
    confirmSwitch: Mock<() => void> = vi.fn();
    cancelSwitch: Mock<() => void> = vi.fn();
    showErrorTab: Mock<() => void> = vi.fn();
    clearRuleError: Mock<(ruleId: string) => void> = vi.fn();
    setTestRequester: Mock<(id: string | null) => void> = vi.fn();
    setTestFolder: Mock<(id: string | null) => void> = vi.fn();
    runTest: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);
    retryOptions: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);
    selectAutomation: Mock<(id: string) => void> = vi.fn();
    searchAiModels: Mock<(query: string) => void> = vi.fn();
    dispose: Mock<() => void> = vi.fn();

    constructor(vm: StepDrawerPresenter.ViewModel = createStepDrawerVm()) {
        this.vm = vm;
        makeAutoObservable(this, {
            vm: observableRef,
            open: false,
            done: false,
            dismiss: false,
            close: false,
            confirmSwitch: false,
            cancelSwitch: false,
            showErrorTab: false,
            clearRuleError: false,
            setTestRequester: false,
            setTestFolder: false,
            runTest: false,
            retryOptions: false,
            selectAutomation: false,
            searchAiModels: false,
            dispose: false
        });
    }

    setVm(overrides: Partial<StepDrawerPresenter.ViewModel>): void {
        this.vm = createStepDrawerVm({ ...this.vm, ...overrides });
    }
}
