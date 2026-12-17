import type { Container } from "@webiny/di";
import { KernelExecutionId } from "@webiny/api-kernel-core";
import { GraphQLSchemaCacheFeature } from "@webiny/api-graphql";
import { EncryptionKeyCacheFeature } from "@webiny/api-core/features/encryption/index.js";
import { JwksStoreFeature } from "@webiny/api-core/idp/index.js";
import {
    ApiRequestRegistration,
    createLogger,
    registerRootAllowedRequestHeaders,
    registerRootBuildParams
} from "@webiny/api-composition-core";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { registerRootExtensions } from "@webiny/handler";
import { pinoLambdaDestination } from "pino-lambda";
import { StructuredLogFormatter } from "pino-lambda";
import type { WebinyApiCompositionConfig } from "./types.js";
import { registerWebinyApiInOneContainer } from "./registerWebinyApiChild.js";
import { TenantScopesRootFeature } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";

/**
 * ROOT container registration that is not transport-specific: build params, logger, caches, and
 * the storage variant (which brings its own database). Shared by both AWS Lambda composition roots.
 */
export async function registerWebinyApiRoot(
    container: Container,
    config: WebinyApiCompositionConfig
): Promise<void> {
    // ── Build params ───────────────────────────────────────────
    // Values from the deploy: the same for every request and tenant, so they live in the root, and
    // every request container and tenant scope reads them from here.
    await registerRootBuildParams(container, config.extensions());

    // ── Root extensions ────────────────────────────────────────
    // `<ApiExtension root>`: registered once, here, before the storage, so what the storage's
    // connections use (their connection types and error handlers) is there when it registers.
    await registerRootExtensions(container, config.extensions());

    // ── Logger ─────────────────────────────────────────────────
    // One per Lambda instance, in CloudWatch's structured format. Every request container inherits it.
    const formatter = new StructuredLogFormatter();
    const destination = pinoLambdaDestination({ formatter });
    /*
     * The formatter writes `awsRequestId` as the line's `requestId`. The execution id is the
     * invocation's request id (`context.awsRequestId` on a Lambda, the `lambda-web-request-id` header on
     * a web function). Read per line, not set per invocation as pino-lambda's `lambdaRequestTracker`
     * does: that keeps one id in a global, and a web function runs several requests at once.
     */
    const executionId = container.resolve(KernelExecutionId);
    const logger = createLogger(destination, () => {
        return { awsRequestId: executionId.getId() };
    });
    container.registerInstance(Logger, logger);

    // Identity providers are not registered here. Each one comes from its project extension (e.g.
    // `<Cognito/>` registers CognitoIdpFeature), which registers in the request container. The
    // request auth step resolves from that container after extensions have registered, so it sees
    // them.

    // ── GraphQL schema cache ───────────────────────────────────
    // Root, so a built schema outlives the request that built it: one build per Lambda instance
    // instead of one per request.
    GraphQLSchemaCacheFeature.register(container);

    // ── Encryption key cache ───────────────────────────────────
    // Root, so the scrypt-derived key is computed once per Lambda instance instead of per request.
    EncryptionKeyCacheFeature.register(container);
    // Root, so identity providers' signing keys are fetched once per process, not per request.
    JwksStoreFeature.register(container);

    // ── Tenant scopes ──────────────────────────────────────────
    // Every event's handler chain runs in its tenant's scope. An HTTP transport's chain runs at
    // request level instead, and its router enters the tenant's scope after CORS and the tenant
    // step (`registerHttpTransport`).
    TenantScopesRootFeature.register(container);

    // ── Request registration ───────────────────────────────────
    // What a request has, in one container, for work outside a request that needs one: the SQL
    // schema setup builds one on its own connection.
    container.registerInstance(ApiRequestRegistration, {
        register: (requestContainer, options) => {
            return registerWebinyApiInOneContainer(requestContainer, config, options);
        }
    });

    // ── Storage (variant-specific: database, CMS storage ops, registries, OpenSearch core) ──
    await config.registerRootStorage(container);

    // ── CORS allowed headers ───────────────────────────────────
    // The request headers extensions allow in the CORS preflight: read once per Lambda instance, for
    // the CORS step, which runs at request level, before any tenant scope (where extensions register).
    // Last: it registers what a request has, the extensions included, in a throwaway container.
    await registerRootAllowedRequestHeaders(container);
}
