/**
 * A field id written for a reader: `heroHeadline` reads `Hero headline`.
 *
 * Deliberately conservative. It splits camel case, snake case and kebab case and capitalises the
 * first word, and does nothing cleverer: a field id is not a label, and dressing it up further
 * would suggest a fidelity that is not there.
 */
export class FieldName {
    private constructor(private readonly name: string) {}

    static fromFieldId(fieldId: string): FieldName {
        const spaced = fieldId
            .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
            .replace(/[_-]+/g, " ")
            .trim()
            .toLowerCase();

        if (spaced === "") {
            return new FieldName(fieldId);
        }

        return new FieldName(spaced.charAt(0).toUpperCase() + spaced.slice(1));
    }

    toString(): string {
        return this.name;
    }
}
