import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { EventPublisher } from "@webiny/app/features/eventPublisher/abstractions.js";
import { ListWorkflowsUseCase } from "~/features/listWorkflows/abstractions.js";
import { GetTargetWorkflowStateUseCase } from "~/features/getTargetWorkflowState/abstractions.js";
import { RequestReviewUseCase } from "~/features/requestReview/abstractions.js";
import { StartStepUseCase } from "~/features/startStep/abstractions.js";
import { ApproveStepUseCase } from "~/features/approveStep/abstractions.js";
import { RejectStepUseCase } from "~/features/rejectStep/abstractions.js";
import { TakeOverStepUseCase } from "~/features/takeOverStep/abstractions.js";
import { CancelWorkflowStateUseCase } from "~/features/cancelWorkflowState/abstractions.js";
import type { IWorkflow, IWorkflowState } from "~/types.js";
import { WorkflowStatePresenter as Abstraction } from "./abstractions.js";
import { WorkflowStatePresenter } from "./WorkflowStatePresenter.js";

const APP = "cms.article";
const REVISION_ID = "entry-1#0001";

const workflow = {
    id: "workflow-1",
    app: APP,
    name: "Workflow",
    steps: [{ id: "step-1", title: "Review", color: "#000000", teams: [], notifications: [] }]
} as unknown as IWorkflow;

interface IDeferred<T> {
    promise: Promise<T>;
    resolve(value: T): void;
    reject(error: Error): void;
}

const createDeferred = <T>(): IDeferred<T> => {
    let resolve!: IDeferred<T>["resolve"];
    let reject!: IDeferred<T>["reject"];
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

const setup = () => {
    const workflows = createDeferred<IWorkflow[]>();
    const state = createDeferred<IWorkflowState | null>();

    const listWorkflows = vi.fn(() => workflows.promise);
    const getTargetWorkflowState = vi.fn(() => state.promise);

    const container = new Container();
    container.registerInstance(ListWorkflowsUseCase, {
        execute: listWorkflows
    } as unknown as ListWorkflowsUseCase.Interface);
    container.registerInstance(GetTargetWorkflowStateUseCase, {
        execute: getTargetWorkflowState
    } as unknown as GetTargetWorkflowStateUseCase.Interface);
    container.registerInstance(RequestReviewUseCase, {} as RequestReviewUseCase.Interface);
    container.registerInstance(StartStepUseCase, {} as StartStepUseCase.Interface);
    container.registerInstance(ApproveStepUseCase, {} as ApproveStepUseCase.Interface);
    container.registerInstance(RejectStepUseCase, {} as RejectStepUseCase.Interface);
    container.registerInstance(TakeOverStepUseCase, {} as TakeOverStepUseCase.Interface);
    container.registerInstance(
        CancelWorkflowStateUseCase,
        {} as CancelWorkflowStateUseCase.Interface
    );
    container.registerInstance(IdentityContext, {
        getIdentity: () => ({ id: "user-1" })
    } as unknown as IdentityContext.Interface);
    container.registerInstance(EventPublisher, {
        publish: vi.fn()
    } as unknown as EventPublisher.Interface);
    container.register(WorkflowStatePresenter);

    return {
        presenter: container.resolve(Abstraction),
        workflows,
        state,
        listWorkflows,
        getTargetWorkflowState
    };
};

describe("WorkflowStatePresenter.init", () => {
    it("loads the workflows and the review state at the same time", async () => {
        const { presenter, workflows, state, listWorkflows, getTargetWorkflowState } = setup();

        const init = presenter.init(APP, REVISION_ID, "Article");

        // Neither request has finished, and both have started.
        expect(listWorkflows).toHaveBeenCalledTimes(1);
        expect(getTargetWorkflowState).toHaveBeenCalledWith({
            app: APP,
            targetRevisionId: REVISION_ID
        });

        workflows.resolve([workflow]);
        state.resolve(null);
        await init;

        expect(presenter.vm.hasWorkflow).toBe(true);
        expect(presenter.vm.hasState).toBe(false);
        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.error).toBeNull();
    });

    it("ignores the review state when the app has no workflow", async () => {
        const { presenter, workflows, state } = setup();

        const init = presenter.init(APP, REVISION_ID, "Article");

        workflows.resolve([]);
        state.reject(new Error("No workflow."));
        await init;

        expect(presenter.vm.hasWorkflow).toBe(false);
        expect(presenter.vm.hasState).toBe(false);
        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.error).toBeNull();
    });

    it("shows an error when the review state can't be loaded", async () => {
        const { presenter, workflows, state } = setup();

        const init = presenter.init(APP, REVISION_ID, "Article");

        workflows.resolve([workflow]);
        state.reject(new Error("State failed."));
        await init;

        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.error).toMatchObject({ message: "State failed." });
    });
});
