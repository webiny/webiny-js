import Error from "@webiny/error";
import type { File } from "~/domain/file/types.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FmPermissions } from "~/features/shared/abstractions.js";
import { AssetAuthorizer } from "../abstractions.js";
import { type IAssetAuthorizer } from "../abstractions.js";

export class PrivateAuthenticatedAuthorizer implements IAssetAuthorizer {
    private identityContext: IdentityContext.Interface;
    private permissions: FmPermissions.Interface;

    constructor(identityContext: IdentityContext.Interface, permissions: FmPermissions.Interface) {
        this.identityContext = identityContext;
        this.permissions = permissions;
    }

    async authorize(file: File) {
        if (file.accessControl?.type !== "private-authenticated") {
            return;
        }

        if (this.identityContext.getIdentity().isAnonymous()) {
            throw this.notAuthorized();
        }

        if (!(await this.permissions.canRead("file"))) {
            throw this.notAuthorized();
        }
    }

    private notAuthorized() {
        return new Error({
            code: "Security/Identity/NotAuthorized",
            message: "You're not authorized to access this asset!"
        });
    }
}

export const PrivateAuthenticatedAuthorizerImpl = AssetAuthorizer.createImplementation({
    implementation: PrivateAuthenticatedAuthorizer,
    dependencies: [IdentityContext, FmPermissions]
});
