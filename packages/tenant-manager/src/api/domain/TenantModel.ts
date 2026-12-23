import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { RootTenantId, TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantModelExtension } from "./TenantModelExtension.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

/**
 * The Tenant model exists only in root's scope: every tenant's entry lives in root's CMS, whichever
 * tenant created it. Other tenants manage theirs through the Tenant Manager GraphQL, which runs on
 * root; in their own CMS the model would always be empty.
 */
class TenantModelFactory implements ModelFactory.Interface {
    constructor(
        private tenantContext: TenantContext.Interface,
        private extensions: TenantModelExtension.Interface[]
    ) {}

    async execute(builder: ModelFactory.Builder) {
        if (!RootTenantId.isRoot(this.tenantContext.getTenant().id)) {
            return [];
        }

        const model = builder
            .public({
                modelId: TENANT_MODEL_ID,
                name: "Tenant",
                group: "hidden"
            })
            .description("Manage system tenants.")
            .titleFieldId("name")
            .icon("fas/building")
            .singularApiName("Tenant")
            .pluralApiName("Tenants")
            .tags([
                "$publishing:false",
                "$hidden:true",
                "$collaboration:false",
                "$layoutPanel:false",
                "$aiAssistant:false"
            ]);

        model
            .fields(fields => ({
                name: fields
                    .text()
                    .label("Name")
                    .description("Enter a tenant name")
                    .required()
                    .renderer("textInput"),
                logo: fields
                    .file()
                    .imagesOnly()
                    .label("Logo")
                    .description(
                        "Shown next to the tenant's name in the admin navigation. Without a logo, the tenant's initials are shown."
                    ),
                description: fields
                    .longText()
                    .label("Description")
                    .description("Enter a short tenant description")
                    .renderer("textarea")
                    .required(),
                status: fields
                    .text()
                    .label("Status")
                    .defaultValue("disabled")
                    .renderer("hidden")
                    .predefinedValues([
                        {
                            value: "enabled",
                            label: "Enabled"
                        },
                        {
                            value: "disabled",
                            label: "Disabled"
                        }
                    ]),
                isInstalled: fields
                    .boolean()
                    .label("Is installed?")
                    .renderer("hidden")
                    .defaultValue(false),
                // The tenant that created this one: set once, when the entry is created.
                parent: fields.text().label("Parent").renderer("hidden"),
                // The tenant's path (see `TenantPath`): set once, when the entry is created.
                path: fields.text().label("Path").renderer("hidden"),
                extensions: fields.object().renderer("passthrough")
            }))
            .layout([["name"], ["logo"], ["description"], ["extensions"]]);

        for (const modifier of this.extensions) {
            model.fields(fields => {
                const extensions = fields.extend().object();
                modifier.execute(extensions);

                return { extensions };
            });
        }

        return [model];
    }
}

export default ModelFactory.createImplementation({
    implementation: TenantModelFactory,
    dependencies: [TenantContext, [TenantModelExtension, { multiple: true }]]
});
