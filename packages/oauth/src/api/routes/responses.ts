import type { HttpRouteHandler } from "@webiny/api-kernel-core";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";

/*
 * What the OAuth endpoints answer with. Tokens and codes must never be cached by anything in
 * between (RFC 6749 §5.1), and neither are their errors.
 */

export const noStore = (response: HttpRouteHandler.Response): HttpRouteHandler.Response => {
    return response.header("cache-control", "no-store").header("pragma", "no-cache");
};

/** The error as RFC 6749 §5.2 JSON. Anything that isn't a protocol error is the server's fault. */
export const sendJsonError = (response: HttpRouteHandler.Response, error: Error) => {
    const protocolError =
        error instanceof OAuthProtocolError ? error : OAuthProtocolError.serverError(error.message);
    return noStore(response).status(protocolError.status).json(protocolError.toResponseBody());
};

const escapeHtml = (value: string): string => {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
};

/**
 * A page for the browser, for an authorization request that can't be sent back to its client: the
 * client or its redirect URI is the problem, so the person at the browser is the only one to tell.
 */
export const sendErrorPage = (response: HttpRouteHandler.Response, error: Error) => {
    const protocolError =
        error instanceof OAuthProtocolError ? error : OAuthProtocolError.serverError(error.message);

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign-in request refused</title>
<style>
body { font-family: system-ui, sans-serif; max-width: 36rem; margin: 4rem auto; padding: 0 1rem; color: #222; }
code { background: #f2f2f2; padding: 0.1rem 0.3rem; border-radius: 3px; }
</style>
</head>
<body>
<h1>Sign-in request refused</h1>
<p>${escapeHtml(protocolError.message)}</p>
<p>Error: <code>${escapeHtml(protocolError.error)}</code></p>
<p>Start the login again from the app that sent you here.</p>
</body>
</html>`;

    return noStore(response)
        .status(protocolError.error === "server_error" ? 500 : 400)
        .header("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'")
        .html(html);
};
