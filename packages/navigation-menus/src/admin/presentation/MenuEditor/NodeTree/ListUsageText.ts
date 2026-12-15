/** How many of the allowed list nodes the menu has. */
export class ListUsageText {
    public static of(count: number, max: number): string {
        return `${count} of ${max} in this menu`;
    }
}
