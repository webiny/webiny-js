import type { SignInLinkPathDto } from "./types.js";

const CONSENT_NOTICE = {
    title: "An app wants access to your Webiny account",
    description:
        "Sign in to review the request. You'll choose whether to allow or deny access next."
};

/** The pages Admin keeps through the sign-in, and which one a path is. */
export class SignInLinkPaths {
    static readonly AUTHORIZE_PATH = "/oauth/authorize";
    static readonly DEVICE_PATH = "/device";

    // OAuth's own: the consent screen an app's sign-in opens, and the Device page.
    static readonly CONSENT_PAGES: readonly SignInLinkPathDto[] = [
        { path: SignInLinkPaths.AUTHORIZE_PATH, notice: CONSENT_NOTICE },
        { path: SignInLinkPaths.DEVICE_PATH, notice: CONSENT_NOTICE }
    ];

    private constructor(private readonly paths: readonly SignInLinkPathDto[]) {}

    static from(paths: readonly SignInLinkPathDto[]): SignInLinkPaths {
        return new SignInLinkPaths([...paths]);
    }

    // Only OAuth's own pages.
    static consentPages(): SignInLinkPaths {
        return SignInLinkPaths.from(SignInLinkPaths.CONSENT_PAGES);
    }

    // `null` when Admin doesn't keep this path.
    match(pathname: string): SignInLinkPathDto | null {
        for (const candidate of this.paths) {
            if (SignInLinkPaths.covers(candidate.path, pathname)) {
                return candidate;
            }
        }
        return null;
    }

    private static covers(path: string, pathname: string): boolean {
        if (path.endsWith("/")) {
            return pathname.startsWith(path) && pathname.length > path.length;
        }
        return pathname === path;
    }
}
