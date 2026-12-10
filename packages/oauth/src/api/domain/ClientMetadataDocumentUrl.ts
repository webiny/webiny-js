import { Result } from "@webiny/feature/api";
import { OAuthUnknownClientError } from "./errors.js";

/**
 * A `client_id` that is the URL of the client's metadata document (Client ID Metadata Documents):
 * `https`, with a path, and nothing that makes two spellings of one URL possible: no fragment, no
 * credentials, no `.` or `..` segments.
 */
export class ClientMetadataDocumentUrl {
    private static readonly MAX_LENGTH = 2000;

    private constructor(private readonly url: URL) {}

    /** Whether the `client_id` means to be a metadata document URL at all, valid or not. */
    static isCandidate(clientId: string): boolean {
        return clientId.startsWith("https://");
    }

    /** Refused with the rule `clientId` breaks when it isn't a valid metadata document URL. */
    static parse(clientId: string): Result<ClientMetadataDocumentUrl, OAuthUnknownClientError> {
        const refuse = (reason: string) => {
            return Result.fail(
                new OAuthUnknownClientError(
                    clientId,
                    `"${clientId}" isn't a valid client metadata document URL: ${reason}`
                )
            );
        };

        if (clientId.length > ClientMetadataDocumentUrl.MAX_LENGTH) {
            return refuse(`it is longer than ${ClientMetadataDocumentUrl.MAX_LENGTH} characters.`);
        }

        const url = URL.parse(clientId);
        if (!url) {
            return refuse("it isn't a URL.");
        }
        if (url.protocol !== "https:") {
            return refuse("it must be https.");
        }
        if (url.username || url.password) {
            return refuse("it must not carry credentials.");
        }
        if (clientId.includes("#")) {
            return refuse("it must not have a fragment.");
        }
        if (url.pathname === "/") {
            return refuse("it must have a path.");
        }

        const segments = clientId.slice(`https://${url.host}`.length).split(/[/?]/);
        if (segments.some(segment => segment === "." || segment === "..")) {
            return refuse('it must not have "." or ".." segments.');
        }
        if (url.href !== clientId) {
            return refuse(`it must be written in its normalized form, "${url.href}".`);
        }
        return Result.ok(new ClientMetadataDocumentUrl(url));
    }

    /** The host name the document is fetched from, lower case, without brackets around IPv6. */
    hostname(): string {
        return this.url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    }

    toString(): string {
        return this.url.href;
    }
}
