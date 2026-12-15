import type { TestRoutingResultVm } from "~/admin/editor/model/testRouting/TestRoutingResultVm.js";
import type { TestRoutingVm } from "./abstractions.js";
import { TEST_ROUTING_MESSAGES } from "./testRoutingMessages.js";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";

export type TestRoutingStatus = "idle" | "running" | "done" | "failed";

export interface BuildTestRoutingVmParams {
    state: TestRoutingState;
    currentSignature: string;
}

export class TestRoutingState {
    requesterId!: string | null;
    folderId!: string | null;
    status!: TestRoutingStatus;
    result!: TestRoutingResultVm | null;
    errorMessage!: string | null;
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

    public static failureMessage(error: InspectRoutingUseCase.Error): string {
        if (error.is(WorkflowErrorCode.Validation)) {
            return `${TEST_ROUTING_MESSAGES.failedPrefix}${error.message}`;
        }
        return TEST_ROUTING_MESSAGES.noResponse;
    }
}
