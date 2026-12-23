export class BuildErrorMessage {
    static from(error: unknown): string {
        return error instanceof Error ? error.message : String(error);
    }
}
