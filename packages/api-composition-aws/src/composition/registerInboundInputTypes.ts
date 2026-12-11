import type { Container } from "@webiny/di";
import { BackgroundTaskInputType } from "@webiny/api-kernel-core";
import { ScheduledActionInputType } from "@webiny/api-kernel-core";
import { EventBridgeInputType } from "@webiny/api-kernel-aws";
import { WebSocketInputType } from "@webiny/api-kernel-aws";
import { BackgroundTasksAwsFeature } from "@webiny/background-tasks-aws";
import { BulkActionsEventBridgeLambdaHandlerFeature } from "@webiny/api-headless-cms-bulk-actions-aws";
import { DeleteTemporaryUploadsEventBridgeFeature } from "@webiny/api-file-manager-s3";
import { ScheduledActionLambdaHandler } from "@webiny/api-scheduler";
import { WebSocketTenantSource } from "@webiny/api-websockets-aws";
import { ActivityLogSweepEventBridgeFeature } from "~/activityLogSweep/feature.js";

/**
 * Registers every NON-HTTP way this Lambda can be invoked: the event type that recognises the
 * payload shape, plus the handler the dispatcher resolves once it matches. (The HTTP transport is
 * registered by `ApiGatewayFeature`, which also brings the router.)
 *
 * Both halves are required. An event type with no handler resolves to an empty handler chain and
 * the invocation silently does nothing; a handler with no event type fails the dispatch outright
 * with "No input type matched the incoming input".
 *
 * This lives in one function so the set is testable, and so an inbound transport cannot be
 * half-wired. Two bugs of exactly that shape have already shipped: WebSockets ($connect never
 * dispatched, so server→client push was dead) and EventBridge Scheduler (schedules were created
 * and fired, but the invocation was rejected, so scheduled publishing silently never happened).
 */
export function registerInboundInputTypes(container: Container): void {
    // Background task invocations (Step Functions → Lambda directly). BackgroundTasksAwsFeature
    // registers the Lambda handler + StepFunctionService (the AWS dispatch transport).
    container.register(BackgroundTaskInputType);
    BackgroundTasksAwsFeature.register(container);

    // EventBridge invocations: the daily rules that empty the trash bins and delete old temporary
    // uploads, and the weekly activity log sweep. Each handler passes an event that isn't its own
    // on to the next.
    container.register(EventBridgeInputType);
    BulkActionsEventBridgeLambdaHandlerFeature.register(container);
    DeleteTemporaryUploadsEventBridgeFeature.register(container);
    ActivityLogSweepEventBridgeFeature.register(container);

    // EventBridge Scheduler invocations (a scheduled publish/unpublish firing). SchedulerAwsFeature
    // wires only the OUTBOUND side (creating the schedule), so the inbound half belongs here.
    container.register(ScheduledActionInputType);
    container.register(ScheduledActionLambdaHandler);

    // API Gateway WebSocket invocations ($connect/$disconnect/$default). The connection handlers
    // come from WebsocketsFeature in the tenant scope's stack, and the event runs in the tenant
    // the client names.
    container.register(WebSocketInputType);
    container.register(WebSocketTenantSource);
}
