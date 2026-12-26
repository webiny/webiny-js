import { createAbstraction } from "@webiny/feature/api";
import type { ZodType } from "zod";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import type { StepRunTaskIdentity } from "~/api/domain/review/types.js";

export interface WorkflowAiToolContext {
    review: ReviewData;
    step: ReviewStep;
    requester: Actor;
    task: StepRunTaskIdentity;
}

export interface WorkflowAiToolResult {
    ok: boolean;
    data?: unknown;
    error?: string;
}

export interface IWorkflowAiTool<TInput = unknown> {
    readonly name: string;
    readonly title: string;
    readonly description: string;
    readonly label: string;
    readonly summary: string;
    readonly changesContent?: boolean;
    readonly inputSchema: ZodType<TInput>;
    execute(input: TInput, context: WorkflowAiToolContext): Promise<WorkflowAiToolResult>;
}

export const WorkflowAiTool = createAbstraction<IWorkflowAiTool>("WorkflowAiTool");

export namespace WorkflowAiTool {
    export type Interface<TInput = unknown> = IWorkflowAiTool<TInput>;
    export type Context = WorkflowAiToolContext;
    export type Result = WorkflowAiToolResult;
}
