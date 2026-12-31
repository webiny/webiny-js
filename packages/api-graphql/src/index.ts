export * from "./errors.js";
export * from "./responses.js";
export * from "./utils/index.js";
export * from "./plugins/index.js";
export * from "./createRequestBody.js";
export * from "./jsonContentType.js";
export * from "./processRequestBody.js";
export * from "./createResolverDecorator.js";
export * from "./ResolverDecoration.js";
export * from "./ParsedSdl.js";
export * from "./engine/index.js";
export * from "./executableSchema/index.js";
export * from "./graphql/staticSchemaKey.js";

// Backward-compat stub — the Fastify GraphQL route was replaced by GraphQLRoute
// registered via GraphQLEngineFeature. This default export is a no-op.
export default () => [];
