import zod from "zod";
import type { Container } from "@webiny/feature/api";
import { WorkflowAiTool } from "~/api/features/aiTools/WorkflowAiTool/index.js";

export const TEST_AI_TOOL_NAME = "testTool";

export const testAiToolInputSchema = zod.object({ note: zod.string() });

export type TestAiToolInput = zod.infer<typeof testAiToolInputSchema>;

export interface TestAiToolOverrides {
    name?: string;
    title?: string;
    description?: string;
    label?: string;
    summary?: string;
    changesContent?: boolean;
    result?: WorkflowAiTool.Result;
}

export interface TestAiToolCall {
    input: TestAiToolInput;
    context: WorkflowAiTool.Context;
}

export class TestWorkflowAiTool implements WorkflowAiTool.Interface<TestAiToolInput> {
    public readonly name: string;
    public readonly title: string;
    public readonly description: string;
    public readonly label: string;
    public readonly summary: string;
    public readonly changesContent?: boolean;
    public readonly inputSchema = testAiToolInputSchema;
    public readonly executeCalls: TestAiToolCall[] = [];
    private readonly result: WorkflowAiTool.Result | undefined;

    public constructor(overrides: TestAiToolOverrides = {}) {
        this.name = overrides.name ?? TEST_AI_TOOL_NAME;
        this.title = overrides.title ?? "Test tool";
        this.description = overrides.description ?? "A tool for tests.";
        this.label = overrides.label ?? "Test tool label";
        this.summary = overrides.summary ?? "A summary for tests.";
        this.changesContent = overrides.changesContent;
        this.result = overrides.result;
    }

    public async execute(
        input: TestAiToolInput,
        context: WorkflowAiTool.Context
    ): Promise<WorkflowAiTool.Result> {
        this.executeCalls.push({ input, context });
        return (
            this.result ?? {
                ok: true,
                data: {
                    note: input.note,
                    reviewId: context.review.id,
                    stepId: context.step.id,
                    requesterId: context.requester.id,
                    taskId: context.task.id
                }
            }
        );
    }
}

export const registerTestAiTool = (
    container: Container,
    overrides: TestAiToolOverrides = {}
): TestWorkflowAiTool => {
    const tool = new TestWorkflowAiTool(overrides);
    container.registerInstance(WorkflowAiTool, tool as WorkflowAiTool.Interface);
    return tool;
};
