import { createAbstraction } from "@webiny/feature/admin";
import type { SignInLinkPathDto } from "~/admin/domain/types.js";
import type { SignInLinkPaths } from "~/admin/domain/SignInLinkPaths.js";

/**
 * The Admin pages someone can be sent to while signed out, which Admin keeps through the sign-in
 * and opens again afterwards: Okta, Auth0, Cognito federation and tenant switches all come back to
 * Admin's home page, which would otherwise lose them. The sign-in screen shows the page's notice
 * meanwhile.
 *
 * OAuth adds its consent screen and Device page. Another package adds its own page with
 * `<SignInLinkPath />`, mounted before the sign-in (outside `AdminConfig`). The keeper reads the
 * registry when it runs, so a package mounted after OAuth is still in time.
 */
export interface ISignInLinkPathRegistry {
    add(path: SignInLinkPathDto): void;
    list(): SignInLinkPaths;
}

export const SignInLinkPathRegistry = createAbstraction<ISignInLinkPathRegistry>(
    "OAuth/SignInLinkPathRegistry"
);

export namespace SignInLinkPathRegistry {
    export type Interface = ISignInLinkPathRegistry;
}
