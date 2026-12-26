import { Result } from "@webiny/feature/api";
import { InlineFileTooLargeError } from "./errors.js";
import { InvalidInlineFileError } from "./errors.js";

/**
 * A small file an AI agent sends inside its tool call, as base64: an SVG, some JSON, a short text.
 * The tool's arguments are written by the model token by token, so only small files belong here;
 * anything bigger is imported from a URL.
 */
export class InlineFileContents {
    static readonly MAX_BYTES = 256 * 1024;
    // The longest base64 text MAX_BYTES can take: 4 characters for every 3 bytes, padded.
    static readonly MAX_BASE64_LENGTH = Math.ceil(InlineFileContents.MAX_BYTES / 3) * 4;
    private static readonly BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

    private constructor(private readonly contents: Buffer) {}

    /**
     * The length is checked before anything is decoded, so an oversized argument costs no memory
     * beyond the string itself.
     */
    static fromBase64(
        base64: string
    ): Result<InlineFileContents, InlineFileTooLargeError | InvalidInlineFileError> {
        if (base64.length > InlineFileContents.MAX_BASE64_LENGTH) {
            return Result.fail(
                new InlineFileTooLargeError({ maxSize: InlineFileContents.MAX_BYTES })
            );
        }
        if (base64.length % 4 !== 0 || !InlineFileContents.BASE64.test(base64)) {
            return Result.fail(new InvalidInlineFileError());
        }

        const contents = Buffer.from(base64, "base64");
        if (contents.byteLength > InlineFileContents.MAX_BYTES) {
            return Result.fail(
                new InlineFileTooLargeError({ maxSize: InlineFileContents.MAX_BYTES })
            );
        }
        return Result.ok(new InlineFileContents(contents));
    }

    toBuffer(): Buffer {
        return this.contents;
    }
}
