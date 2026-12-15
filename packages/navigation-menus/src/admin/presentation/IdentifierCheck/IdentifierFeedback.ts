import type { IdentifierState } from "./IdentifierState.js";

export interface IdentifierValidation {
    isValid: false;
    message: string;
}

/** What an identifier input shows: its `note` and `validation` props. */
export interface IdentifierFeedbackVm {
    note: string | undefined;
    validation: IdentifierValidation | undefined;
}

/** The note or error message an identifier input shows for a check state. */
export class IdentifierFeedback {
    private static readonly CHECKING_TEXT = "Checking…";
    private static readonly AVAILABLE_TEXT = "Available";
    private static readonly INVALID_TEXT = "Use lowercase letters, numbers and hyphens.";

    private constructor(
        public readonly note: string | undefined,
        private readonly message: string | undefined
    ) {}

    /** `checkFailedNote` is the note shown when the availability check itself failed. */
    public static from(
        state: IdentifierState,
        checkFailedNote: string | undefined
    ): IdentifierFeedback {
        switch (state.kind) {
            case "checking":
                return new IdentifierFeedback(IdentifierFeedback.CHECKING_TEXT, undefined);
            case "available":
                return new IdentifierFeedback(IdentifierFeedback.AVAILABLE_TEXT, undefined);
            case "taken":
                return new IdentifierFeedback(
                    undefined,
                    `${state.takenByTitle} already uses this identifier.`
                );
            case "invalid":
                return new IdentifierFeedback(undefined, IdentifierFeedback.INVALID_TEXT);
            case "error":
                return new IdentifierFeedback(checkFailedNote, undefined);
            default:
                return new IdentifierFeedback(undefined, undefined);
        }
    }

    public get validation(): IdentifierValidation | undefined {
        if (!this.message) {
            return undefined;
        }
        return { isValid: false, message: this.message };
    }

    public toVm(): IdentifierFeedbackVm {
        return { note: this.note, validation: this.validation };
    }
}
