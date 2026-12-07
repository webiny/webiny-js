import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";

export const AutoInstall = defineExtension({
    type: "Project/AutoInstall",
    tags: { runtimeContext: "project", hosting: "aws" },
    description: "Install Webiny on first deploy, optionally creating the first admin user.",
    paramsSchema: z.object({
        adminUser: z
            .object({
                firstName: z.string().describe("Admin user first name"),
                lastName: z.string().describe("Admin user last name"),
                email: z.string().email().describe("Admin user email"),
                password: z.string().min(8).describe("Admin user password (minimum 8 characters)")
            })
            .optional()
            .describe(
                "First admin user, created at install. Required for identity providers that create users at install (Cognito, SelfHostedAuth). Omit it for external identity providers (Okta, Auth0), whose users are created on first login."
            )
    })
});
