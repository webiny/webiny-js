import { USERS } from "@webiny/api-core/domain/tenancy/coreDataKinds.js";
import { TenantDataKind } from "@webiny/api-core/domain/tenancy/TenantDataKind.js";

/*
 * After the users: a login has no tenant of its own, so its user tells whose it is. DynamoDB has no
 * logins.
 */
export const SELF_HOSTED_LOGINS = TenantDataKind.create({
    id: "selfHostedAuth/logins",
    label: "self-hosted logins",
    after: [USERS],
    uniqueFields: [{ name: "email" }],
    decidesAccess: true,
    isOptional: true
});
