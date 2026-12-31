import {
    type ImageFormat,
    SUPPORTED_OUTPUT_FORMATS,
    formatFromContentType
} from "~/features/assetDelivery/assetTypes/image/imageFormat.js";

/**
 * The image format a request asks for: a concrete format, `"auto"`, or nothing usable.
 *
 * Like `imageFormat.ts`, this module must NOT import `sharp`: the GraphQL API handler loads it.
 */
export class RequestedImageFormat {
    static readonly NEGOTIATED = "auto";

    private constructor(private readonly value: string | undefined) {}

    static from(raw: unknown): RequestedImageFormat {
        return new RequestedImageFormat(typeof raw === "string" ? raw : undefined);
    }

    /** Whether the output format depends on the `Accept` header. */
    isNegotiated(): boolean {
        return this.value === RequestedImageFormat.NEGOTIATED;
    }

    /**
     * The concrete output format, or `undefined` when the original format should be kept.
     *
     * `"auto"` negotiates from the `Accept` header (AVIF ▸ WebP ▸ keep original), which
     * is how we approach `next/image`'s automatic modern-format delivery. A WebP source
     * always keeps its format: it is already a modern one, and `sharp` can't write an
     * animated WebP as AVIF.
     */
    resolve(acceptHeader: string | undefined, sourceContentType: string): ImageFormat | undefined {
        if (!this.isNegotiated()) {
            return SUPPORTED_OUTPUT_FORMATS.find(format => format === this.value);
        }

        if (formatFromContentType(sourceContentType) === "webp") {
            return undefined;
        }

        const accept = acceptHeader ?? "";
        if (accept.includes("image/avif")) {
            return "avif";
        }
        if (accept.includes("image/webp")) {
            return "webp";
        }
        return undefined;
    }
}
