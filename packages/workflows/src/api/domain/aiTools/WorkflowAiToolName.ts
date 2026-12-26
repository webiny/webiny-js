export class WorkflowAiToolName {
    private static readonly PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

    static isValid(name: string): boolean {
        return WorkflowAiToolName.PATTERN.test(name);
    }
}
