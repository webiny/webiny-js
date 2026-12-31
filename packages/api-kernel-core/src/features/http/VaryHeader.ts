export class VaryHeader {
    private constructor(private readonly names: string[]) {}

    static from(value: string | undefined): VaryHeader {
        const names: string[] = [];
        for (const part of (value ?? "").split(",")) {
            const name = part.trim().toLowerCase();
            if (name && !names.includes(name)) {
                names.push(name);
            }
        }
        return new VaryHeader(names);
    }

    add(header: string): VaryHeader {
        const name = header.toLowerCase();
        if (this.names.includes(name)) {
            return this;
        }
        return new VaryHeader([...this.names, name]);
    }

    toString(): string {
        return this.names.join(", ");
    }
}
