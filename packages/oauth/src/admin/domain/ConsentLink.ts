import type { BrowserLocationDto } from "./types.js";

/**
 * A link into one of Admin's consent screens: the one the API's `/oauth/authorize` redirects to,
 * or the Device page a device login points to. Kept as the path and query, so it works on any Admin URL.
 */
export class ConsentLink {
    static readonly AUTHORIZE_PATH = "/oauth/authorize";
    static readonly DEVICE_PATH = "/device";

    private constructor(private readonly url: string) {}

    static forAuthorizationRequest(requestId: string): ConsentLink {
        const query = new URLSearchParams({ request: requestId });
        return new ConsentLink(`${ConsentLink.AUTHORIZE_PATH}?${query}`);
    }

    // The Device page with the code filled in, or the empty page when there is no code yet.
    static forDevice(userCode: string): ConsentLink {
        if (!userCode) {
            return new ConsentLink(ConsentLink.DEVICE_PATH);
        }
        const query = new URLSearchParams({ user_code: userCode });
        return new ConsentLink(`${ConsentLink.DEVICE_PATH}?${query}`);
    }

    // `null` when the browser is anywhere else.
    static fromLocation(location: BrowserLocationDto): ConsentLink | null {
        const pathname = ConsentLink.normalizePathname(location.pathname);
        if (pathname !== ConsentLink.AUTHORIZE_PATH && pathname !== ConsentLink.DEVICE_PATH) {
            return null;
        }
        return new ConsentLink(`${pathname}${location.search}`);
    }

    // A link read back from storage; `null` when it isn't a consent link.
    static fromString(url: string): ConsentLink | null {
        const queryStart = url.indexOf("?");
        if (queryStart === -1) {
            return ConsentLink.fromLocation({ pathname: url, search: "" });
        }
        return ConsentLink.fromLocation({
            pathname: url.slice(0, queryStart),
            search: url.slice(queryStart)
        });
    }

    isAt(location: BrowserLocationDto): boolean {
        const here = ConsentLink.fromLocation(location);
        if (!here) {
            return false;
        }
        return here.url === this.url;
    }

    toString(): string {
        return this.url;
    }

    private static normalizePathname(pathname: string): string {
        if (pathname.length > 1 && pathname.endsWith("/")) {
            return pathname.slice(0, -1);
        }
        return pathname;
    }
}
