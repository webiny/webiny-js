import { IdentityContext } from "~/features/security/IdentityContext/abstractions.js";
import { AccessControlRuleMatcher as Abstraction } from "./abstractions.js";

class AccessControlRuleMatcherImpl implements Abstraction.Interface {
    constructor(private identityContext: IdentityContext.Interface) {}

    // Rule values follow the folder-permission target format: `admin:<userId>` or `team:<teamSlug>`.
    matches(rule: Abstraction.Rule): boolean {
        const identity = this.identityContext.getIdentity();
        if (!identity.isAuthenticated || typeof rule.value !== "string") {
            return false;
        }

        const separator = rule.value.indexOf(":");
        const scope = rule.value.slice(0, separator);
        const id = rule.value.slice(separator + 1);
        if (separator === -1 || !id) {
            return false;
        }

        if (scope === "admin") {
            return identity.id === id;
        }
        if (scope === "team") {
            return identity.teams.some(team => team.slug === id);
        }
        return false;
    }
}

export const AccessControlRuleMatcher = Abstraction.createImplementation({
    implementation: AccessControlRuleMatcherImpl,
    dependencies: [IdentityContext]
});
