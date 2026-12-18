# Admin Use Cases Return `Result`; Gateways Throw `GatewayError`; Repositories Wrap It in `DomainError`

Admin use cases and repositories follow the API's pattern: `execute` returns
`Promise<Result<T, E>>`, and `E` is a union of errors that extend `BaseError` with a `code`. The
gateway plays the part of the API's storage layer: it returns plain values and throws, and the only
thing it throws is a `GatewayError`. The repository wraps that with `DomainError.from(error)`, so
nothing above the repository depends on the gateway layer.

```ts
// Bad — the gateway drops the API's code and data, and the error escapes through the use case.
async execute(id: string) {
  const response = await this.client.execute<Response>({ query, variables: { id } });
  if (response.folders.getFolder.error) {
    throw new Error(response.folders.getFolder.error.message);
  }
  return response.folders.getFolder.data;
}
```

```ts
// Good — the gateway throws a GatewayError with the API's code, message and data...
async execute(id: string): GetFolderGateway.Return {
  // `unwrapGraphQLResponse` always returns `{ data, meta? }`; `meta` is a list's pagination.
  const { data } = await unwrapGraphQLResponse(async () => {
    const response = await this.client.execute<Response>({ query, variables: { id } });
    return response.folders.getFolder;
  });
  return data;
}

// ...and the repository wraps it in a DomainError (same code, message and data; the original as
// `reason`) and returns that as the failed Result.
async execute(id: string): GetFolderRepository.Return {
  let dto: FolderDto | null;
  try {
    dto = await this.gateway.execute(id);
  } catch (error) {
    return Result.fail(DomainError.from(error));
  }

  if (!dto) {
    return Result.fail(new FolderNotFoundError(id));
  }

  return Result.ok(Folder.create(dto));
}
```

- **Layers.** Gateway: returns values, throws `GatewayError` only (usually through
  `unwrapGraphQLResponse`). Repository: catches it and returns `Result.fail(DomainError.from(error))`,
  updates its cache only on success. Nothing above the repository (use case, presenter, hook,
  decorator, errors interface) imports `GatewayError`. Use case: returns `Result`. A use case that calls a gateway directly does
  the repository's job itself.
- **Don't rename errors.** The API's codes are already namespaced by domain (`Aco/Folder/NotFound`).
  `DomainError.from` keeps the gateway error's `code`, `message` and `data` as they are; a repository
  never changes the `code` or drops `data`. It is also the one place a repository could later map a
  code onto a specific domain class, without changing any public type.
- **Domain error classes use the API's codes.** Declare them in the domain's `errors.ts`
  (`FolderNotFoundError` with `code = "Aco/Folder/NotFound"`) and list them in the feature's
  `IXxxErrors` interface, together with `domain: DomainError` for any code the feature doesn't declare. Export the errors interface of every
  exported use case, so an extension can add its own errors with module augmentation.
- **Read errors with `error.is(code)`**, never `instanceof`: an error the API sent is a
  `DomainError` at runtime, whatever class describes its code. What the gateway threw is
  `error.reason`.
- **A missing record is a failure.** No `Result.ok(null)`: a lookup that finds nothing fails with the
  domain's NotFound error.
- **No `try/catch` around a use case.** Presenters, hooks and components check `result.isFail()`.
  A hook that only passes a use case through returns its `Result`.
- **Synchronous getters stay plain values.** A repository method that only reads MobX state already
  in memory (`getConfig(): Config | undefined`) cannot fail and is read while rendering, so it
  returns the value. Only async (I/O) methods return `Result`.

Prior art: the folder features in `app-aco` (`packages/app-aco/src/features/folders/`).
