# Error Codes Are `App/Entity/Error`

Every error class's `code` has three parts: the app's namespace, the entity the error is about, and
what went wrong.

- **App** is the package's existing namespace: `Cms`, `WebsiteBuilder`, `Webhooks`, `TenantManager`,
  `Security`, `Workflows`, …
- **Entity** is what the error is about: `Entry`, `Page`, `Webhook`, `Tenant`, `Identity`, …
- **Error** says what went wrong. Use the names the existing codes use: `NotFound`, `NotAuthorized`,
  `AlreadyExists`, `ValidationError`, `PersistenceError`.

```ts
// Bad: a flat code and a two-part code. Neither says which app's error it is, or what it is about.
export class WebhookNotFoundError extends BaseError {
  override readonly code = "WEBHOOK_NOT_FOUND" as const;
}

export class WebhookModelNotFoundError extends BaseError {
  override readonly code = "Webhooks/ModelNotFound" as const;
}
```

```ts
// Good
export class WebhookNotFoundError extends BaseError {
  override readonly code = "Webhooks/Webhook/NotFound" as const;
}

export class WebhookModelNotFoundError extends BaseError {
  override readonly code = "Webhooks/WebhookModel/NotFound" as const;
}
```

**Identity errors share one code.** "Not signed in" is `Security/Identity/NotAuthenticated` in
every app; don't declare a `MyApp/NotAuthenticated`. A general "not authorized" that isn't about one
feature's permission is `Security/Identity/NotAuthorized`. A missing permission that belongs to a feature
stays in that feature, with its entity: `Cms/Entry/NotAuthorized`, `Webhooks/Webhook/NotAuthorized`.

**The API and the admin use the same code.** The API sends its error's code to the admin unchanged,
and the admin declares an error class with that same code so `result.error.is(code)` matches it.
Rename a code on both sides at once, or the admin stops recognizing the error.

Not covered by this rule: `@webiny/sdk`'s own client codes (`HTTP_ERROR`, `API_ERROR`, …) and
`createZodError`'s shared `VALIDATION_FAILED_INVALID_FIELDS`.

Related: [admin-use-cases-return-result.md](./admin-use-cases-return-result.md) for how the admin
reads these codes.
