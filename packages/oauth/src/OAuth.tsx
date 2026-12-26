import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { ApiExtension } from "@webiny/project/extensions/index.js";
import { AdminExtension } from "@webiny/project/extensions/index.js";
import { BuildParam } from "@webiny/project/extensions/index.js";
import { ExtensionDefinitions } from "@webiny/project/extensions/index.js";
import { FeatureFlag } from "@webiny/project";
import { OAUTH_BUILD_PARAM } from "~/api/domain/constants.js";
import type { OAuthConfigInput } from "~/api/domain/OAuthConfig.js";
import { IssuerDomain } from "~/api/domain/IssuerDomain.js";

/**
 * Webiny as an OAuth 2.1 authorization server, so apps (MCP clients and others) can sign in to the
 * project: they register themselves, the API issues the tokens, and Admin is where the person signs
 * in and allows the app.
 *
 * Every project gets it through `DefaultExtensions`, with the defaults. To change them, mount it
 * once more in the project's `webiny.config.tsx` with props:
 * `<OAuth grantLifetime={30 * 24 * 3600} clients={{ allowedRedirectHosts: ["claude.ai"] }} />`.
 * Mounting it twice is safe: both mounts add the same API and Admin extensions, which the build adds
 * once, and only a mount with props writes the `OAuth` build param, so the project never names that
 * param or its shape. Mount it with props only once.
 *
 * Behind a tunnel or on another domain, `<OAuth issuerDomain="abc.ngrok.app" />` makes the issuer
 * (and every endpoint apps are sent to) `https://abc.ngrok.app` plus the path Webiny uses anyway:
 * `https://abc.ngrok.app/api` behind the standalone dev proxy, `https://abc.ngrok.app` on AWS. Give
 * the domain only, optionally with a port.
 *
 * To turn it off, use the feature flags, `<Project.FeatureFlags features={{ oauth: false }} />`,
 * which keeps it out of both builds. A mount can't remove what `DefaultExtensions` already added.
 */
export const OAuth = defineExtension({
    type: "Project/OAuth",
    tags: { runtimeContext: "project", hosting: "all" },
    description:
        "Configure Webiny's OAuth 2.1 authorization server: how long connections and access tokens last, and which apps may connect.",
    paramsSchema: z.object({
        grantLifetime: z
            .number()
            .int()
            .positive()
            .optional()
            .describe(
                "How long a connection lasts, in seconds, from when the person allows it. Absolute: refreshing never extends it. Defaults to 7 days."
            ),
        accessTokenLifetime: z
            .number()
            .int()
            .positive()
            .optional()
            .describe(
                "How long an access token lasts, in seconds. Never past the connection's end. Defaults to 30 minutes."
            ),
        clients: z
            .object({
                allowedRedirectHosts: z
                    .array(z.string())
                    .optional()
                    .describe(
                        "Host names apps may send the browser back to, e.g. `claude.ai` or `*.example.com` for any subdomain. Leave it out to allow every host. Loopback redirects count too: list `127.0.0.1` or `localhost` to keep local clients such as Claude Code."
                    ),
                dynamicRegistration: z
                    .boolean()
                    .optional()
                    .describe(
                        "`false` turns off app registration at `POST /oauth/register` (RFC 7591). On by default."
                    ),
                metadataDocuments: z
                    .boolean()
                    .optional()
                    .describe(
                        "`false` stops accepting an app that names itself by the `https` URL of its metadata document (Client ID Metadata Documents). On by default."
                    )
            })
            .optional()
            .describe(
                "Which apps may connect. Open by default; the person still approves each app."
            ),
        issuerDomain: z
            .string()
            .superRefine((value, ctx) => {
                const domain = IssuerDomain.parse(value);
                if (domain.isFail()) {
                    ctx.addIssue({ code: "custom", message: domain.error.message });
                }
            })
            .optional()
            .describe(
                "The domain apps reach the API on, e.g. an ngrok tunnel's `abc.ngrok.app`, optionally with a port. The issuer becomes `https://` + it + the path Webiny uses anyway (`/api` behind the standalone dev proxy). The domain only: no scheme, no path. Defaults to the deployment's API URL."
            )
    }),
    render: props => {
        const settings: Omit<OAuthConfigInput, "signingKey"> = {
            grantLifetime: props.grantLifetime,
            accessTokenLifetime: props.accessTokenLifetime,
            clients: props.clients,
            issuerDomain: props.issuerDomain
        };
        // Unset settings are left out, so the build param holds only what the project sets.
        const value = Object.fromEntries(
            Object.entries(settings).filter(([, setting]) => setting !== undefined)
        );
        /*
         * Without settings there is no build param: the API reads a missing one as all defaults.
         * `DefaultExtensions` renders an `<OAuth />` without settings, so the project's own
         * `<OAuth grantLifetime={...} />` is the only one that writes the param, whichever renders
         * last. The API and Admin extensions are imported once either way.
         */
        const hasSettings = Object.keys(value).length > 0;

        return (
            <>
                <ExtensionDefinitions src={import.meta.dirname + "/definitions.js"} />
                <FeatureFlag.CanUseOAuth>
                    <ApiExtension src={import.meta.dirname + "/api/Extension.js"} />
                    <AdminExtension src={import.meta.dirname + "/admin/Extension.js"} />
                    {hasSettings ? (
                        <BuildParam paramName={OAUTH_BUILD_PARAM} value={value} />
                    ) : null}
                </FeatureFlag.CanUseOAuth>
            </>
        );
    }
});
