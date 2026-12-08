import { SetAdminCustomDomains } from "@webiny/project-extensions-aws/abstractions/features/pulumi/index.js";
import { applyCustomDomain } from "~/pulumi/apps/customDomain.js";
import { type CustomDomainParams } from "~/pulumi/apps/customDomain.js";
import type { AdminPulumiApp } from "~/pulumi/apps/admin/createAdminPulumiApp.js";

export class DefaultSetAdminCustomDomains implements SetAdminCustomDomains.Interface {
    constructor(private app: AdminPulumiApp) {}

    execute(params: CustomDomainParams) {
        applyCustomDomain(this.app.resources.cloudfront, params);
    }
}
