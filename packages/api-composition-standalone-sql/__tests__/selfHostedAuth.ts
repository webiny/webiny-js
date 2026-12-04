import { createRegisterExtensionPlugin } from "@webiny/handler";
import { SelfHostedAuthExtension } from "@webiny/self-hosted-auth";
import { SelfHostedAuthSqlExtension } from "@webiny/self-hosted-auth-sql";

/**
 * Mirrors what `<SelfHostedAuth />` and `<SelfHostedAuthSql />` generate into `extensions.ts`: the
 * self-hosted identity provider and its SQL login storage. Without them nobody can log in.
 */
export const selfHostedAuth = [
    createRegisterExtensionPlugin(ctx => {
        SelfHostedAuthExtension.register(ctx.container);
    }),
    createRegisterExtensionPlugin(ctx => {
        SelfHostedAuthSqlExtension.register(ctx.container);
    })
];
