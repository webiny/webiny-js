import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { vi } from "vitest";
import type { Mock } from "vitest";
import type { IModelPanelViewModel } from "~/admin/editor/presentation/modelPanel/abstractions.js";
import type { ModelListStatus } from "~/admin/editor/presentation/modelPanel/abstractions.js";
import type { ModelPanelContext } from "~/admin/editor/presentation/modelPanel/abstractions.js";
import type { ModelPanelPresenter } from "~/admin/editor/presentation/modelPanel/abstractions.js";
import type { WorkflowModelRow } from "~/admin/editor/domain/types.js";
import { createModelPanelVm } from "./createModelPanelVm.js";

/*
 * The panel presenter with a settable `vm` and mocked commands, for the components that read it
 * through `useFeature`.
 */
export class FakeModelPanelPresenter implements ModelPanelPresenter.Interface {
    vm: IModelPanelViewModel;
    listStatus: ModelListStatus = "ready";
    listError: string | null = null;
    selectedRow: WorkflowModelRow | null = null;
    firstRow: WorkflowModelRow | null = null;
    init: Mock<(context: ModelPanelContext) => Promise<void>> = vi.fn();
    setSearch: Mock<ModelPanelPresenter.Interface["setSearch"]> = vi.fn();
    setWorkflowFilter: Mock<ModelPanelPresenter.Interface["setWorkflowFilter"]> = vi.fn();
    loadMore: Mock<ModelPanelPresenter.Interface["loadMore"]> = vi.fn();
    retry: Mock<ModelPanelPresenter.Interface["retry"]> = vi.fn();
    findRow: Mock<ModelPanelPresenter.Interface["findRow"]> = vi.fn().mockReturnValue(null);
    select: Mock<ModelPanelPresenter.Interface["select"]> = vi.fn();
    bindWorkflow: Mock<ModelPanelPresenter.Interface["bindWorkflow"]> = vi.fn();
    dispose: Mock<ModelPanelPresenter.Interface["dispose"]> = vi.fn();

    constructor(vm: IModelPanelViewModel = createModelPanelVm()) {
        this.vm = vm;
        makeAutoObservable(this, {
            vm: observableRef,
            selectedRow: observableRef,
            firstRow: observableRef,
            init: false,
            setSearch: false,
            setWorkflowFilter: false,
            loadMore: false,
            retry: false,
            findRow: false,
            select: false,
            bindWorkflow: false,
            dispose: false
        });
    }

    setVm(vm: IModelPanelViewModel): void {
        this.vm = vm;
    }
}
