/** How many custom fields the developers added to the node form. */
export class CustomFieldsText {
    public static of(count: number): string {
        if (count === 1) {
            return "1 field added by your developers";
        }
        return `${count} fields added by your developers`;
    }
}
