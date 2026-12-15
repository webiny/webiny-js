/** How many custom fields the developers added to the node form. */
export class CustomFieldsText {
    public static of(count: number): string {
        return count === 1
            ? "1 field added by your developers"
            : `${count} fields added by your developers`;
    }
}
