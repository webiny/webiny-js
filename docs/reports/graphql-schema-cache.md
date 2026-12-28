# GraphQL schema cache: request and tenant isolation

Date: 2026-12-28. Checked at commit `5ca0ea3891` (`next`). All findings are fixed in the branch that adds this report. The text below describes the code before the fixes.

## Question

GraphQL schemas are built once and reused by later requests in the same process. Can a cached schema carry something over from the request that built it, or can other requests change what is cached? Tenants can have different models, so requests from different tenants were the main scenario. The review started from [#6497](https://github.com/webiny/webiny-js/pull/6497).

## Answer

- #6497 introduced none of the problems below. It changes how a schema is assembled, not the caches, their keys or any resolver.
- No case was found where a tenant runs on another tenant's schema, or where a cached schema uses an earlier request's identity, permissions or entries.
- Three older defects are described here. A fourth finding, SEC-70, is tracked privately.

| # | Finding | Crosses | Status |
| --- | --- | --- | --- |
| 1 | `ref` type names are shared between tenants | Tenants | Reproduced on a deployed environment |
| 2 | The CMS cache key ignores the license | Requests | Stale cache reproduced, live license change not tested |
| 3 | The CMS cache key ignores fields of code-defined models | Requests | Stale cache reproduced, real-world trigger is plausible |
| SEC-70 | Tracked privately | | |

## How the caches work

| | Main API | CMS |
| --- | --- | --- |
| Code | `packages/api-graphql/src/engine/GraphQLEngine.ts` | `packages/api-headless-cms/src/graphql/getSchema.ts` |
| Entry per | Key only, no tenant part | Tenant and endpoint type |
| Key made of | The schema keys of all factories, or the type definitions, resolver paths and decorator counts | Model ID, singular and plural API names, and `savedOn` of every public model |

## Findings

### 1. `ref` type names are shared between tenants

`packages/api-headless-cms/src/features/graphql/fields/base/RefToGraphQL.ts:75` holds a module-level map, `modelIdToTypeName`, keyed by model ID only. Building a schema writes to it (line 135) and running a query reads it (lines 216 and 264).

1. Tenant A has a model `article` with the API name `Article`. Its read schema is built and cached.
2. Tenant B has the same model ID with the API name `NewsArticle`. Building its schema overwrites the map entry.
3. Tenant A repeats its query on its cached schema and gets `null` with this error:

```
Abstract type "Page_Target" was resolved to a type "NewsArticle" that does not exist inside the schema.
```

**Impact**

- It affects the read and preview endpoints, for `ref` fields that point to two or more models.
- The field stays broken for tenant A until its schema is rebuilt, which can then break tenant B, or until the process restarts.
- On the deployed environment, 40 parallel requests from two tenants gave 17 failed `ref` fields: 16 for one tenant and 1 for the other.
- If tenant B's name also exists in tenant A's union, tenant A should get the wrong `__typename` with no error. This variant was not run.
- Only the type name crosses tenants. Entries do not.

**Fixed:** the map is built inside `createResolver`, so each schema keeps its own names.

### 2. The CMS cache key ignores the license

`packages/workflows-cms/src/api/CmsWorkflowsFeature.ts` adds the `workflow` part of the CMS schema only when the `advancedPublishingWorkflow` feature flag is enabled, which depends on the license. `packages/api-headless-cms/src/graphql/getSchema/generateCacheKey.ts` does not include it.

1. A request arrives while the license is unavailable. Its schema is cached without `workflow`.
2. The license becomes available again.
3. Later requests still get the schema without `workflow`.

**Impact:** Admin queries that select `workflow` should fail validation until a model changes or the process restarts. The same applies after a license upgrade or downgrade.

**Fixed:** the key includes the number of registered `CmsGraphQLSchemaFactory` implementations, so a factory that the license adds or removes changes it. A factory that changes its output without being added or removed is not detected.

### 3. The CMS cache key ignores fields of code-defined models

Models defined in code have no `savedOn`, so the key contains `unknown` for them. If such a model's fields change while its ID and API names stay the same, the old schema is served.

**Impact:** limited to a public model whose definition changes at runtime within one tenant. It does not cross tenants. The two public code-defined models that were read, Language and Tenant, do not do this.

**Fixed:** the key includes the whole definition of a model without `savedOn`, except `createdOn`. If an extension defines a model with a value that changes on every request, such as a default of the current time, its schema is now rebuilt on every request.

## Smaller points

- **Extensions can capture a request's service.** If a main API schema factory has a resolver that reads an injected service through `this`, later requests use the service of the request that built the schema. This was reproduced with a made-up factory. No main API factory in this repository does it, and `packages/api-graphql/src/graphql/abstractions.public.ts` documents the rule. The same applies to a custom CMS field type with injected services, which was not tested.
- **The delete model factory keeps its logger.** A resolver in `packages/api-headless-cms-tasks/src/graphql/deleteModel/index.ts` uses `this.logger` of the request that built the schema. It is only used for logging.
- **Bulk actions keep a request container in memory.** The resolvers created in `packages/api-headless-cms-bulk-actions/src/graphql/BulkActionsGraphQLSchema.ts` keep the building request's container alive for as long as the schema is cached. No later request was found to read from it. This is a memory cost, not a data leak.
- **Overriding a built-in scalar affects the whole process.** If an extension adds resolvers for `String`, `ID` or `Int`, `graphql-tools` changes the shared `graphql` scalar for every schema. This comes from reading its code.

## What was found to be safe

- **Tenant switching:** a request cannot change tenant during a schema build. `TenantContext` rejects a second tenant, and `withTenant` runs in its own container.
- **Main API key without a tenant:** the key covers the model names and fields the schema depends on. Tenants with equal keys can share a schema because no model object is captured.
- **Main API resolvers:** they resolve their dependencies from the current request's container.
- **Core CMS resolvers:** they use the context of the running request. Build-time context is used only for the endpoint type and plugin names.
- **Model, group and loader caches:** they belong to one container or are keyed by tenant.
- **Changed models:** models are listed from storage on every request before the cache lookup, so a saved change leads to a new schema.
- **Parallel builds in the main API:** requests with the same key share one build, and a failed build is not kept.

## How it was checked

By reading the code, running scripts against the built packages with stubbed storage and identity, and testing over HTTP on the `dev` AWS environment. A deploy preview showed no changes, so `dev` already ran this code. The live test used two temporary tenants with the same model IDs and different API names. Both were deleted afterwards.

On `dev`, 200 read requests from the two tenants, 50 at a time, all returned the right tenant's entries. That query had no `ref` field with several models, so finding 1 did not affect it.

After the fixes were deployed to `dev`, the same 40 parallel requests from two tenants returned the right type name every time.

Not checked:

- Findings 2 and 3 on a deployed environment.
- The standalone server.
- Third-party extensions.
- The OpenSearch model index cache.
- The key of the Postgres `estimateCache`, SDK client caches and the SQL schema-memory maps.
