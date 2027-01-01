import type { PipelineLogger } from "~/index.js";

interface LoggedLine {
    level: "debug" | "info" | "warn" | "error";
    message: string;
}

export class RecordingLogger implements PipelineLogger.Interface {
    public readonly lines: LoggedLine[] = [];

    public debug(message: string): void {
        this.lines.push({ level: "debug", message });
    }

    public info(message: string): void {
        this.lines.push({ level: "info", message });
    }

    public warn(message: string): void {
        this.lines.push({ level: "warn", message });
    }

    public error(message: string): void {
        this.lines.push({ level: "error", message });
    }

    public messages(level: LoggedLine["level"]): string[] {
        return this.lines.filter(line => line.level === level).map(line => line.message);
    }
}
