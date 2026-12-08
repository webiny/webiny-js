import { SetApiCustomDomains } from "@webiny/project-extensions-aws/abstractions/features/pulumi/index.js";
import { applyCustomDomain } from "~/pulumi/apps/customDomain.js";
import { type CustomDomainParams } from "~/pulumi/apps/customDomain.js";
import type { ApiPulumiApp } from "~/pulumi/apps/api/createApiPulumiApp.js";

export class DefaultSetApiCustomDomains implements SetApiCustomDomains.Interface {
    constructor(private app: ApiPulumiApp) {}

    execute(params: CustomDomainParams) {
        applyCustomDomain(this.app.resources.cloudfront, params);
    }
}
