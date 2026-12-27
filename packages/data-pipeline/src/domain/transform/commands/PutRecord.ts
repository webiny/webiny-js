import type { Command } from "./Command.js";

interface CreateParams {
    table: string;
    record: Record<string, unknown>;
}

export class PutRecord implements Command {
    public static readonly key = "PUT_RECORD";

    public readonly key = PutRecord.key;

    private constructor(
        public readonly table: string,
        public readonly record: Record<string, unknown>
    ) {}

    public static create(params: CreateParams): PutRecord {
        return new PutRecord(params.table, params.record);
    }
}
