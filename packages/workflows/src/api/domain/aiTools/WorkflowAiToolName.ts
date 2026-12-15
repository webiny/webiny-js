export class WorkflowAiToolName {
    private static readonly PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

    // Whether `name` is a valid `WorkflowAiTool` name: a letter, then up to 63 letters, digits or
    // underscores. Model providers accept tool names of this shape only, and one bad name makes the
    // provider refuse the whole call.
    static isValid(name: string): boolean {
        return WorkflowAiToolName.PATTERN.test(name);
    }
}
