/**
 * Names joined the way a person would: "A", "A and B", "A, B and C".
 *
 * Three at most, then a count, so a revision worked on by nine people doesn't push everything else
 * out of its header.
 */
export class NameList {
    private constructor(private readonly names: readonly string[]) {}

    static of(names: readonly string[]): NameList {
        return new NameList(names);
    }

    toString(): string {
        const names = this.names;

        if (names.length === 0) {
            return "";
        }
        if (names.length === 1) {
            return names[0]!;
        }
        if (names.length === 2) {
            return `${names[0]} and ${names[1]}`;
        }
        if (names.length === 3) {
            return `${names[0]}, ${names[1]} and ${names[2]}`;
        }

        return `${names[0]}, ${names[1]} and ${names.length - 2} others`;
    }
}
