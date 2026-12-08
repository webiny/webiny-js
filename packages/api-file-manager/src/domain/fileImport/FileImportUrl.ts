import { Result } from "@webiny/feature/api";
import { FileImportInvalidUrlError } from "./errors.js";

/**
 * Where a file is imported from: an `https` URL on the public internet, with no credentials in it.
 * Checking where the host resolves to happens when the file is downloaded, not here.
 */
export class FileImportUrl {
    static readonly MAX_LENGTH = 2048;

    private constructor(private readonly url: URL) {}

    static parse(raw: string): Result<FileImportUrl, FileImportInvalidUrlError> {
        const value = raw.trim();
        if (value.length > FileImportUrl.MAX_LENGTH) {
            const shortened = `${value.slice(0, 80)}...`;
            return Result.fail(
                new FileImportInvalidUrlError(
                    shortened,
                    `the URL is longer than ${FileImportUrl.MAX_LENGTH} characters.`
                )
            );
        }

        let url: URL;
        try {
            url = new URL(value);
        } catch {
            return Result.fail(new FileImportInvalidUrlError(value, "it isn't a valid URL."));
        }

        if (url.protocol !== "https:") {
            return Result.fail(
                new FileImportInvalidUrlError(value, "only https:// URLs can be imported.")
            );
        }
        if (url.username || url.password) {
            return Result.fail(
                new FileImportInvalidUrlError(
                    value,
                    "the URL must not contain a user name or password."
                )
            );
        }
        return Result.ok(new FileImportUrl(url));
    }

    /** The target of a redirect from this URL; `location` may be relative. */
    redirectTo(location: string): Result<FileImportUrl, FileImportInvalidUrlError> {
        let target: URL;
        try {
            target = new URL(location, this.url);
        } catch {
            return Result.fail(
                new FileImportInvalidUrlError(location, "it redirected to an invalid URL.")
            );
        }
        return FileImportUrl.parse(target.toString());
    }

    /** The host, without the brackets of an IPv6 address. */
    hostname(): string {
        return this.url.hostname.replace(/^\[|\]$/g, "");
    }

    /** The last segment of the path, decoded; `null` when the path doesn't end in a name. */
    fileName(): string | null {
        const segments = this.url.pathname.split("/");
        const last = segments[segments.length - 1];
        if (!last) {
            return null;
        }
        try {
            return decodeURIComponent(last);
        } catch {
            return last;
        }
    }

    toString(): string {
        return this.url.toString();
    }
}
