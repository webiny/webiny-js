export interface LoggedError {
    fields: Record<string, unknown>;
    message: string;
}

export class RecordingLogger {
    public readonly errors: LoggedError[] = [];

    public error(fields: Record<string, unknown>, message: string): void {
        this.errors.push({ fields, message });
    }
}
