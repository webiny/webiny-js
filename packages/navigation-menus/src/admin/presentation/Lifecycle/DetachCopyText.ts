export class DetachCopyText {
    public static of(title: string, languageLabel: string): string {
        return `${title} (${languageLabel}) is now its own menu.`;
    }
}
