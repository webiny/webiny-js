/** The texts of the delete node dialog. */
export class DeleteNodeDialogText {
    public static title(title: string): string {
        return `Delete ${title}?`;
    }

    public static body(descendants: number): string {
        return `It has ${descendants} nodes under it. They are deleted too.`;
    }
}
