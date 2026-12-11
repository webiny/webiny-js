import { Result } from "@webiny/feature/api";
import { InvalidIssuerDomainError } from "./errors.js";

// One DNS label: letters, digits and hyphens, not starting or ending with a hyphen.
const LABEL = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const DOMAIN = new RegExp(`^${LABEL}(?:\\.${LABEL})*(?::(\\d{1,5}))?$`, "i");
const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;

/**
 * The domain the project gives the issuer (`<OAuth issuerDomain="abc.ngrok.app" />`), e.g. an ngrok
 * tunnel's: a host name, optionally with a port, and nothing else. The issuer is always `https`, and
 * Webiny keeps choosing the path, so a scheme or a path is refused rather than guessed at.
 */
export class IssuerDomain {
    // Lowercase, without the default `:443`, as a URL's host.
    private constructor(private readonly host: string) {}

    /** Refused, with what's wrong in words for the project's author, when `raw` isn't a domain. */
    static parse(raw: string): Result<IssuerDomain, InvalidIssuerDomainError> {
        const refuse = (message: string) => {
            return Result.fail(new InvalidIssuerDomainError(raw, message));
        };

        if (SCHEME.test(raw)) {
            return refuse(
                `"${raw}" has a scheme. Give the domain only, e.g. "abc.ngrok.app": the issuer is always https.`
            );
        }
        if (/[/?#]/.test(raw)) {
            return refuse(
                `"${raw}" has a path. Give the domain only, e.g. "abc.ngrok.app": Webiny adds the path.`
            );
        }

        const notADomain = `"${raw}" isn't a domain. Give one like "abc.ngrok.app", optionally with a port: "abc.ngrok.app:8443".`;
        const match = DOMAIN.exec(raw);
        if (!match) {
            return refuse(notADomain);
        }

        const port = match[1];
        if (port !== undefined && (Number(port) < 1 || Number(port) > 65535)) {
            return refuse(`"${raw}" has a port outside 1-65535.`);
        }

        // A URL refuses some hosts the pattern allows, e.g. a numeric last label that isn't an IPv4
        // address (`abc.123`, `999.1.1.1`).
        const url = URL.parse(`https://${raw}`);
        if (!url) {
            return refuse(notADomain);
        }
        return Result.ok(new IssuerDomain(url.host));
    }

    /**
     * The domain a raw config value gives, or none for a missing or invalid one: `<OAuth />` has
     * already told the project's author what's wrong with it.
     */
    static fromUnknown(value: unknown): IssuerDomain | null {
        if (typeof value !== "string") {
            return null;
        }
        const domain = IssuerDomain.parse(value);
        return domain.isOk() ? domain.value : null;
    }

    /** The issuer on this domain: `https`, this domain, and the `path` Webiny chose (`/api`, or ``). */
    toIssuer(path: string): string {
        return `https://${this.host}${path}`;
    }

    toString(): string {
        return this.host;
    }
}
