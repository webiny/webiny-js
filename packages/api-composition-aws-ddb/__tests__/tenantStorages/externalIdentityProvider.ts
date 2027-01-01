import { createRegisterExtensionPlugin } from "@webiny/handler";
import { JwtIdentityProvider } from "@webiny/api-core/idp/index.js";

const ISSUER = "test-okta";

/* Signs users in the way Okta and Auth0 do: the identity provider decides, not a user record. */
class ExternalIdentityProvider implements JwtIdentityProvider.Interface {
    isApplicable(payload: JwtIdentityProvider.JwtPayload) {
        return payload.iss === ISSUER;
    }

    async getIdentity(_: string, { payload }: JwtIdentityProvider.Jwt) {
        const id = String(payload.sub);
        return {
            id,
            displayName: id,
            type: "admin",
            profile: { email: `${id}@example.com`, external: true },
            context: { canAccessTenant: true }
        } as JwtIdentityProvider.IdentityData;
    }
}

export const externalIdentityProvider = createRegisterExtensionPlugin(({ container }) => {
    container.register(
        JwtIdentityProvider.createImplementation({
            implementation: ExternalIdentityProvider,
            dependencies: []
        })
    );
});

/* A token of a user. Unsigned: the identity provider above doesn't check it. */
export const createExternalToken = (id: string): string => {
    const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString("base64url");
    const header = encode({ alg: "HS256", typ: "JWT" });
    const payload = encode({ iss: ISSUER, sub: id });
    return `${header}.${payload}.unsigned`;
};
