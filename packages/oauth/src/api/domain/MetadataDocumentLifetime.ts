import { METADATA_DOCUMENT_DEFAULT_MAX_AGE } from "./constants.js";
import { METADATA_DOCUMENT_MAX_MAX_AGE } from "./constants.js";
import { METADATA_DOCUMENT_MIN_MAX_AGE } from "./constants.js";

/**
 * How long a client's metadata document, or the failure to get it, is reused before it is fetched
 * again: what the document's `Cache-Control` allows, never shorter than a short minimum (so a
 * `no-store` document or a failing host isn't fetched once per request) and never longer than a day.
 */
export class MetadataDocumentLifetime {
    private constructor(readonly seconds: number) {}

    /** From the `Cache-Control` the document was served with. */
    static fromCacheControl(header: string | undefined): MetadataDocumentLifetime {
        const directives = (header ?? "").toLowerCase();
        if (directives.includes("no-store") || directives.includes("no-cache")) {
            return MetadataDocumentLifetime.minimum();
        }

        const match = directives.match(/(?:^|[,\s])max-age=(\d+)/);
        if (!match) {
            return new MetadataDocumentLifetime(METADATA_DOCUMENT_DEFAULT_MAX_AGE);
        }
        const seconds = Math.min(Number(match[1]), METADATA_DOCUMENT_MAX_MAX_AGE);
        return new MetadataDocumentLifetime(Math.max(seconds, METADATA_DOCUMENT_MIN_MAX_AGE));
    }

    /** For a document that couldn't be fetched or read: retried after the minimum. */
    static afterFailure(): MetadataDocumentLifetime {
        return MetadataDocumentLifetime.minimum();
    }

    private static minimum(): MetadataDocumentLifetime {
        return new MetadataDocumentLifetime(METADATA_DOCUMENT_MIN_MAX_AGE);
    }

    /** The moment, in ms, a document fetched at `now` stops being reused. */
    expiresAt(now: number): number {
        return now + this.seconds * 1000;
    }
}
