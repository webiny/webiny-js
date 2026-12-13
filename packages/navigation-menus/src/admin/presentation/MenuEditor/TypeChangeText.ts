/**
 * The body of the confirm of a node type change (Plan 9 Decisions 2 and 19): what the change
 * clears and which child nodes move up. `loses`: a field would be lost.
 */
export class TypeChangeText {
    private constructor(private readonly text: string) {}

    static from(
        oldTypeLabel: string,
        fieldLabels: string[],
        loses: boolean,
        liftedChildren: number
    ): TypeChangeText {
        let childNodesMove = `${liftedChildren} child nodes move`;
        if (liftedChildren === 1) {
            childNodesMove = "1 child node moves";
        }
        if (!loses && liftedChildren > 0) {
            return new TypeChangeText(
                `Its ${childNodesMove} up one level. The title and custom fields stay.`
            );
        }
        const moves = `its ${childNodesMove} up one level`;
        if (fieldLabels.length === 0) {
            if (liftedChildren === 0) {
                return new TypeChangeText(`Its ${oldTypeLabel} settings are cleared.`);
            }
            return new TypeChangeText(`Its ${oldTypeLabel} settings are cleared, and ${moves}.`);
        }
        const labels = fieldLabels.join(", ");
        const cleared = `These fields of ${oldTypeLabel} are cleared: ${labels}.`;
        if (liftedChildren === 0) {
            return new TypeChangeText(`${cleared} The title, custom fields and child nodes stay.`);
        }
        return new TypeChangeText(`${cleared} The title and custom fields stay, and ${moves}.`);
    }

    toString(): string {
        return this.text;
    }
}
