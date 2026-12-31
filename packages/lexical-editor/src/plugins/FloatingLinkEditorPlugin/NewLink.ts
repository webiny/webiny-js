import type { LinkData } from "./types.js";

/** A link that isn't in the content yet. */
export class NewLink {
    private static readonly URL = "https://";

    /** The data a new link starts with. */
    static create(): LinkData {
        return { url: NewLink.URL, target: null, alt: null };
    }
}
