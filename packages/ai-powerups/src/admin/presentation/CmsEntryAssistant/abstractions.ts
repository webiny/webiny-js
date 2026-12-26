import { createAbstraction } from "@webiny/feature/admin";
import type { EntryEditorState } from "./describeEntry.js";

/** The entry editor as the assistant reads it. Observable: the connector follows its changes. */
export interface EntryEditorSource {
    /** The entry and its form, or null while none is loaded. */
    state(): EntryEditorState | null;
    /** Whether the user can save this entry. The tools are offered only while they can. */
    canEdit(): boolean;
}

export interface IEntryEditorAssistantConnector {
    /**
     * Connect the assistant to the entry editor: describe the entry with every question, and offer
     * the tools that change its form while the user can save it. Follows the source as it changes.
     * Replaces any earlier connection.
     */
    attach(source: EntryEditorSource): void;
    /** Take the entry context and the tools away, when the editor closes. */
    detach(): void;
}

/** Connects the content entry editor to the admin assistant while the editor is open. */
export const EntryEditorAssistantConnector = createAbstraction<IEntryEditorAssistantConnector>(
    "CmsEntryAssistant/EntryEditorAssistantConnector"
);

export namespace EntryEditorAssistantConnector {
    export type Interface = IEntryEditorAssistantConnector;
    export type Source = EntryEditorSource;
}
