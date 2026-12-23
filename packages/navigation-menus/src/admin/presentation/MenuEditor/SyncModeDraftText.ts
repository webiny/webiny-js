export type ModeSwitchAction = "unpublish" | "rollback";

export class SyncModeDraftText {
    static readonly SENTENCE = "Its sync mode switches to Draft.";

    static readonly TITLE = "Sync mode is now Draft";

    static message(
        action: ModeSwitchAction,
        version: number | null,
        languageLabel: string
    ): string {
        const text = action === "rollback" ? `Rolling back to revision ${version}` : "Unpublishing";
        return `${text} stopped automatic publishing for ${languageLabel}.`;
    }
}
