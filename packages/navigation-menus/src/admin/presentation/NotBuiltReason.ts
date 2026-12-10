import { SHARED_REASONS } from "./sharedReasons.js";

/** What the reason reads of one menu of a group. */
export interface NotBuiltMember {
    /** The menu has a published revision: a build only builds that one. */
    hasPublished: boolean;
    status: string;
    isCopy: boolean;
    syncMode: string | null;
    /** Nodes needing or missing a translation (a copy; 0 for an original). */
    flagged: number;
    duplicating: boolean;
}

/** The counts `flagged` sums. */
export interface NotBuiltFlags {
    needsTranslation: number;
    missingTranslation: number;
}

export interface NotBuiltReasonInput extends NotBuiltMember {
    slugConflict: boolean;
    stopped: boolean;
}

// Placeholders, designer list.
const UNPUBLISHED = "This menu is unpublished, so the website no longer gets it.";
const ONLY_PUBLISHED = "Only published menus are built.";
const AFTER_SYNC = `${ONLY_PUBLISHED} This copy publishes by itself after its next sync. Publish it to build it now.`;
const SWITCH_MODE = `${ONLY_PUBLISHED} Publish this copy, or switch it to a publishing sync mode.`;
const PUBLISH_MENU = `${ONLY_PUBLISHED} Publish this menu.`;
const SLUG_CONFLICT =
    "The identifier is in use by another menu, so nothing is built. Change the identifier.";
const STOPPED = "The last build stopped before this menu was built. Rebuild it.";
const WAITING = "Waiting for the first build. Rebuild if this stays.";

/** Why a menu is "Not built": the first matching rule's text. */
export class NotBuiltReason {
    private constructor(private readonly input: NotBuiltReasonInput) {}

    static from(input: NotBuiltReasonInput): NotBuiltReason {
        return new NotBuiltReason(input);
    }

    /** The nodes needing or missing a translation; 0 without counts (an original). */
    static flagged(flags: NotBuiltFlags | null | undefined): number {
        return (flags?.needsTranslation ?? 0) + (flags?.missingTranslation ?? 0);
    }

    toString(): string | null {
        const input = this.input;
        if (input.duplicating) {
            return SHARED_REASONS.duplicating;
        }
        if (!input.hasPublished) {
            return this.unpublishedText();
        }
        if (input.slugConflict) {
            return SLUG_CONFLICT;
        }
        return input.stopped ? STOPPED : WAITING;
    }

    private unpublishedText(): string {
        const { status, isCopy, syncMode, flagged } = this.input;
        if (status === "unpublished") {
            return UNPUBLISHED;
        }
        if (!isCopy) {
            return PUBLISH_MENU;
        }
        if (syncMode === "publishWhenTranslated" && flagged > 0) {
            return `${ONLY_PUBLISHED} This copy publishes by itself once every node is translated (${flagged} left).`;
        }
        if (syncMode === "publish" || syncMode === "publishWhenTranslated") {
            return AFTER_SYNC;
        }
        if (syncMode === "draft" || syncMode === "manual") {
            return SWITCH_MODE;
        }
        return PUBLISH_MENU;
    }
}
