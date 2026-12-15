import type { TestRoutingResultVm } from "~/admin/editor/model/testRouting/TestRoutingResultVm.js";
import type { TestRoutingVm } from "./abstractions.js";
import { TEST_ROUTING_MESSAGES } from "./testRoutingMessages.js";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";

export type TestRoutingStatus = "idle" | "running" | "done" | "failed";

// The Test routing state of one open step (R300); the drawer presenter replaces it, never mutates it.
export interface BuildTestRoutingVmParams {
    state: TestRoutingState;
    // `TestRoutingResult.signature` of the inputs as they are now.
    currentSignature: string;
}

export class TestRoutingState {
    requesterId!: string | null;
    folderId!: string | null;
    status!: TestRoutingStatus;
    result!: TestRoutingResultVm | null;
    errorMessage!: string | null;
    // The signature of the inputs when the last request was sent; null before the first run.
    signature!: string | null;

    public static initial(): TestRoutingState {
        return {
            requesterId: null,
            folderId: null,
            status: "idle",
            result: null,
            errorMessage: null,
            signature: null
        };
    }

    /*
     * The render-ready Test routing state (R234, R300). A done result is stale when the current
     * signature differs from the one taken when the request was sent; the old result is kept. A failed
     * run has no result. Pure.
     */
    public static toVm(params: BuildTestRoutingVmParams): TestRoutingVm {
        const state = params.state;
        const running = state.status === "running";
        const hasRequester = state.requesterId !== null;

        return {
            requesterId: state.requesterId,
            folderId: state.folderId,
            canRun: hasRequester && !running,
            hint: hasRequester ? null : TEST_ROUTING_MESSAGES.chooseRequester,
            buttonLabel: running ? TEST_ROUTING_MESSAGES.running : TEST_ROUTING_MESSAGES.button,
            status: state.status,
            stale: state.status === "done" && state.signature !== params.currentSignature,
            result: state.status === "done" ? state.result : null,
            errorMessage: state.status === "failed" ? state.errorMessage : null
        };
    }

    /*
     * The failure text of a Test routing run (R300, R306): a Validation error carries the server's
     * message (a rule without a target, a target outside the teams); a failure without an answer and
     * any other server error, `NotAuthorized` included, show that the server did not respond. Pure.
     */
    public static failureMessage(error: InspectRoutingUseCase.Error): string {
        if (error.is(WorkflowErrorCode.Validation)) {
            return `${TEST_ROUTING_MESSAGES.failedPrefix}${error.message}`;
        }
        return TEST_ROUTING_MESSAGES.noResponse;
    }
}
