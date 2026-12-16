interface ParsedModelListCursor {
    offset?: unknown;
}

export class ModelListCursor {
    private constructor(public readonly offset: number) {}

    static at(offset: number): ModelListCursor {
        return new ModelListCursor(offset);
    }

    static decode(value: string): ModelListCursor | null {
        let parsed: unknown;
        try {
            parsed = JSON.parse(Buffer.from(value, "base64").toString("utf8"));
        } catch {
            return null;
        }
        if (typeof parsed !== "object" || parsed === null) {
            return null;
        }
        const offset = (parsed as ParsedModelListCursor).offset;
        if (typeof offset !== "number" || !Number.isInteger(offset) || offset < 0) {
            return null;
        }
        return new ModelListCursor(offset);
    }

    encode(): string {
        return Buffer.from(JSON.stringify({ offset: this.offset })).toString("base64");
    }
}
