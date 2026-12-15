/** The message a menu's `buildErrors` entry stores for a thrown value. */
export class BuildErrorMessage {
    static from(error: unknown): string {
        return error instanceof Error ? error.message : String(error);
    }
}
