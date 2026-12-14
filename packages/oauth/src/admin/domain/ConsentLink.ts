import type { BrowserLocationDto } from "./types.js";
import { SignInLinkPaths } from "./SignInLinkPaths.js";
import type { SignInLinkNoticeDto } from "./types.js";
import type { SignInLinkPathDto } from "./types.js";

/**
 * A link into one of the pages Admin keeps through the sign-in: the consent screen the API's
 * `/oauth/authorize` redirects to, the Device page a device login points to, or a page another
 * package registered (`<SignInLinkPath />`). Kept as the path and query, so it works on any Admin URL.
 */
export class ConsentLink {
    static readonly AUTHORIZE_PATH = SignInLinkPaths.AUTHORIZE_PATH;
    static readonly DEVICE_PATH = SignInLinkPaths.DEVICE_PATH;

    private constructor(
        private readonly url: string,
        private readonly page: SignInLinkPathDto
    ) {}

    // `null` when the browser is on a page Admin doesn't keep.
    static fromLocation(location: BrowserLocationDto, paths: SignInLinkPaths): ConsentLink | null {
        const pathname = ConsentLink.normalizePathname(location.pathname);
        const page = paths.match(pathname);
        if (!page) {
            return null;
        }
        return new ConsentLink(`${pathname}${location.search}`, page);
    }

    // A link read back from storage; `null` when it isn't one Admin keeps.
    static fromString(url: string, paths: SignInLinkPaths): ConsentLink | null {
        const location = ConsentLink.toLocation(url);
        return ConsentLink.fromLocation(location, paths);
    }

    // What the sign-in screen says while the person signs in to reach it.
    get notice(): SignInLinkNoticeDto {
        return this.page.notice;
    }

    // The pending request an authorize link is for; `null` for any other page.
    authorizationRequestId(): string | null {
        const location = ConsentLink.toLocation(this.url);
        if (location.pathname !== ConsentLink.AUTHORIZE_PATH || !location.search) {
            return null;
        }
        const query = new URLSearchParams(location.search);
        return query.get("request") || null;
    }

    isAt(location: BrowserLocationDto): boolean {
        const pathname = ConsentLink.normalizePathname(location.pathname);
        return `${pathname}${location.search}` === this.url;
    }

    toString(): string {
        return this.url;
    }

    private static toLocation(url: string): BrowserLocationDto {
        const queryStart = url.indexOf("?");
        if (queryStart === -1) {
            return { pathname: url, search: "" };
        }
        return { pathname: url.slice(0, queryStart), search: url.slice(queryStart) };
    }

    private static normalizePathname(pathname: string): string {
        if (pathname.length > 1 && pathname.endsWith("/")) {
            return pathname.slice(0, -1);
        }
        return pathname;
    }
}
