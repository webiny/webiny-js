import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import { TEST_ROUTING_MESSAGES } from "./testRoutingMessages.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";

/*
 * The failure text of a Test routing run (R300, R306): a Validation error carries the server's
 * message (a rule without a target, a target outside the teams); a failure without an answer and
 * any other server error, `NotAuthorized` included, show that the server did not respond. Pure.
 */
export const getTestRoutingFailureMessage = (error: InspectRoutingUseCase.Error): string => {
    if (error.is(WorkflowErrorCode.Validation)) {
        return `${TEST_ROUTING_MESSAGES.failedPrefix}${error.message}`;
    }
    return TEST_ROUTING_MESSAGES.noResponse;
};
