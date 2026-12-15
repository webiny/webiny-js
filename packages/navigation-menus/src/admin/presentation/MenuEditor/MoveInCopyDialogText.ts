/** The texts of the move-in-copy dialog, for the original's language. */
export class MoveInCopyDialogText {
    public static title(source: string): string {
        return `Move a node from ${source}?`;
    }

    public static body(source: string): string {
        return `This node came from the ${source} original. The next sync puts it back where ${source} has it. Nodes you added in this copy keep their place.`;
    }
}
