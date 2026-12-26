import React from "react";
import { Admin } from "webiny/extensions";
import { Api } from "webiny/extensions";
import { Cli } from "webiny/extensions";
import { Project } from "webiny/extensions";
import { FeatureFlag } from "@webiny/project";
import { McpServer } from "@webiny/mcp-server";
import { OAuth } from "@webiny/oauth";
import { MyFeature } from "@/extensions/myFeature/Extension.js";
import { AwsExtensions } from "./webiny.config.aws.js";
import { StandaloneExtensions } from "./webiny.config.standalone.js";
import { ApplyDiscountExtension } from "@/extensions/bulkActions/applyDiscount/ApplyDiscountExtension.js";
import { AiContentExtension } from "@/extensions/bulkActions/aiContent/AiContentExtension.js";
// import { PublishValidationExtension } from "@/extensions/publishValidation/PublishValidationExtension.js";

/**
 * In this monorepo we develop both hosting types. The CLI bin sets WEBINY_HOSTING_TYPE ("aws" via
 * `webiny`, "standalone" via `webiny-standalone`). Shared extensions live here; the hosting-specific block
 * below pulls in AWS-only (webiny.config.aws.tsx) or standalone-only (webiny.config.standalone.tsx)
 * extensions so neither leaks into the other hosting type.
 */
const isStandalone = process.env.WEBINY_HOSTING_TYPE === "standalone";

export const FeatureFlags = () => (
    <Project.FeatureFlags
        features={{
            fileManager: {
                threatDetection: false
            },
            recordLocking: true,
            // The Tenant Manager's storage picker, with the local PGlite tenant storages
            // (webiny.config.standalone.tsx) or the PlanetScale one (webiny.config.aws.tsx).
            perTenantStorage:
                process.env.WEBINY_PGLITE_STORAGE === "1" ||
                process.env.WEBINY_DB === "tenant-storages" ||
                Boolean(process.env.PLANETSCALE_S1_APP_PASSWORD)
        }}
    />
);

export const Extensions = () => {
    return (
        <>
            {/* Admin 👇 */}
            <Admin.Extension src={"@/extensions/previewUrlModifier/index.tsx"} />
            {/*<Admin.Extension src={"@/extensions/fileUrlFormatter/index.tsx"} />*/}
            <Admin.Extension src={"@/extensions/sampleEcommerce/index.tsx"} />
            {/*<Admin.Extension src={"@/extensions/saleorEcommerce/index.tsx"} />*/}
            <Admin.Extension src={"@/extensions/customPageTypes/index.tsx"} />
            <Admin.Extension src={"@/extensions/customPageSettings/index.tsx"} />
            <Admin.Extension src={"@/extensions/customFormFieldType/index.tsx"} />
            <Admin.Extension src={"@/extensions/commandPalette/index.tsx"} />
            {/* Dashboard widgets demo: five store widgets with previews in the "Add widget" drawer. */}
            {/*<Admin.Extension src={"@/extensions/dashboardWidgetsDemo/index.tsx"} />*/}
            {/*<Admin.Extension src={"@/extensions/newEntryWizardDemo/index.tsx"} />*/}

            {/* Bulk actions demo: "Apply Discount" bulk action on Products (API + Admin) */}
            <ApplyDiscountExtension />
            {/* Bulk actions demo: "Generate AI summary" bulk action on Products (API + Admin) */}
            {/* IMPORTANT: commented out until we resolve bulk actions bootstrap! */}
            <FeatureFlag.CanUseMultiTenancy>
                <FeatureFlag.CanUse name="aiPowerups">
                    <AiContentExtension />
                </FeatureFlag.CanUse>
            </FeatureFlag.CanUseMultiTenancy>
            <Admin.Extension src={"@/extensions/folderDropConfirmation/index.tsx"} />
            {/* Publish validation demo: structured publish errors and the admin failure events (API + Admin) */}
            {/*<PublishValidationExtension />*/}

            {/*<Admin.Extension src={"@/extensions/AdminTitleLogo/AdminTitleLogo.tsx"} />*/}
            {/*<Admin.Extension src={"/extensions/AdminTheme/AdminTheme.tsx"} />*/}
            {/*<Admin.Extension src={"@/extensions/LexicalPlugin.tsx"} />*/}
            <MyFeature />

            {/* Infra (flavour-agnostic) 👇 */}
            {/* Infra.Crypto.Encryption / Infra.Crypto.Hashing take hosting-specific values (the standalone
                API reads its secrets from env at startup): see webiny.config.aws.tsx and
                webiny.config.standalone.tsx. */}

            {/* Api 👇 */}
            {/*<Api.Extension src={"@/extensions/rendererShowcase/RendererShowcaseModel.ts"} />*/}
            {/*<Admin.Extension src={"@/extensions/rendererShowcase/RendererShowcaseModifier.tsx"} />*/}
            {/* Bulk actions demo: Products model (the bulk actions themselves are registered
                by the <ApplyDiscountExtension /> / <AiContentExtension /> components above) */}
            <Api.Extension src={"/extensions/models/ArticleModel.ts"} />
            <Api.Extension src={"/extensions/models/ProductCategoryModel.ts"} />
            <Api.Extension src={"/extensions/models/ProductModel.ts"} />
            {/* MCP demo (phase 5 checks): a project tool, and a tool hidden from MCP only. */}
            <Api.Extension src={"/extensions/mcpDemo/McpDemo.ts"} />
            <McpServer.HiddenTools tools={["deleteRole"]} />
            {/* OAuth server settings. DefaultExtensions already mounts it with the defaults; these are
                the same values (7 days, 30 minutes), written out as an example. */}
            <OAuth grantLifetime={7 * 24 * 3600} accessTokenLifetime={30 * 60} />
            {/*<Api.Extension src={"/extensions/models/contactSubmission/ContactSubmissionModel.ts"} />*/}
            {/*<Api.Extension src={"/extensions/models/contactSubmission/ContactSubmissionHook.ts"} />*/}
            {/*<Admin.Extension*/}
            {/*    src={"/extensions/models/contactSubmission/EmailEntryListColumn.tsx"}*/}
            {/*/>*/}
            {/*<Api.BuildParam paramName="MY_CUSTOM_BUILD_PARAM" value="customValue" />*/}
            {/*<Api.BuildParam*/}
            {/*    paramName="MY_CUSTOM_BUILD_PARAM-2"*/}
            {/*    value={{ myKey: 2, nested: { foo: "bar" } }}*/}
            {/*/>*/}
            {/*<Admin.BuildParam*/}
            {/*    paramName="MY_CUSTOM_ADMIN_BUILD_PARAM-2"*/}
            {/*    value={{ myKey: 2, nested: { foo: "bar" } }}*/}
            {/*/>*/}
            {/*<Admin.BuildParam paramName="MY_CUSTOM_ADMIN_BUILD_PARAM" value="customAdminValue" />*/}

            {/* Project 👇 */}
            <Project.Telemetry enabled={false} />

            {/* Security 👇 */}
            <Api.Extension src={"/extensions/MyApiKey.ts"} />
            <Api.Extension src={"/extensions/MyApiKeyAfterUpdate.ts"} />

            {/* Code-defined roles, teams and folder-level permissions. The FLP rules grant access
                to `content-team`, which comes from MyTeam.ts, whose role comes from MyRole.ts —
                so all three go together. */}
            <Api.Extension src={"/extensions/MyRole.ts"} />
            <Api.Extension src={"/extensions/MyTeam.ts"} />
            <Api.Extension src={"/extensions/MyFolderPermissions.ts"} />

            {/* CLI 👇 */}
            <Cli.Command src={"/extensions/MyCustomCommand.ts"} />

            {/* Bug reporter 👇 The base ships with Webiny via DefaultExtensions and files reports
                verbatim. These two are ours: a token so the API files the issue itself, and AI
                drafting for the title and steps to reproduce.

                Both the token AND the repository have to be set before anything is filed. A token
                on its own leaves the reporter in compose mode, so that nobody's local build starts
                opening issues on whatever the default repository happens to be. */}
            <Project.BugReporter
                token={process.env.BUG_REPORT_GITHUB_TOKEN || ""}
                repository={process.env.BUG_REPORT_REPOSITORY || ""}
            />
            <Api.Extension src={"@/extensions/bugReportAi/Extension.ts"} />

            {/* Tasks 👇 */}
            <Api.Extension src={"/extensions/tasks/SelfCleaningTask.ts"} />

            {/* Headless CMS 👇 */}
            {/* Set to true to compress model fields before storing them in the database. */}
            <Api.Cms.ModelFieldCompression enabled={false} />

            {/* Mailer 👇 */}
            <Api.Mailer.Smtp
                host={"smtp.webiny.com"}
                port={587}
                user={"smtp-user"}
                password={process.env.SMTP_PASSWORD || "unknown"}
                from={"Webiny <test@webiny.com>"}
                replyTo={"No-reply <no-reply@webiny.com>"}
            />

            {/* Hosting-specific 👇 (AWS: Pulumi + Cognito; Server: SelfHostedAuth) */}
            {isStandalone ? <StandaloneExtensions /> : <AwsExtensions />}
        </>
    );
};
