# Admin Use Cases Return `Result`; Gateways Throw `GatewayError`

Admin use cases and repositories follow the API's pattern: `execute` returns
`Promise<Result<T, E>>`, and `E` is a union of errors that extend `BaseError` with a `code`. The
gateway plays the part of the API's storage layer: it returns plain values and throws, and the only
thing it throws is a `GatewayError`.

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
  return unwrapGraphQLResponse(async () => {
    const response = await this.client.execute<Response>({ query, variables: { id } });
    return response.folders.getFolder;
  });
}

// ...and the repository returns it, unchanged, as the failed Result.
async execute(id: string): GetFolderRepository.Return {
  let dto: FolderDto | null;
  try {
    dto = await this.gateway.execute(id);
  } catch (error) {
    const gatewayError = GatewayError.from(error);
    return Result.fail(gatewayError);
  }

  if (!dto) {
    return Result.fail(new FolderNotFoundError(id));
  }

  return Result.ok(Folder.create(dto));
}
```

- **Layers.** Gateway: returns values, throws `GatewayError` only (usually through
  `unwrapGraphQLResponse`). Repository: catches it and returns `Result.fail(error)`, updates its
  cache only on success. Use case: returns `Result`. A use case that calls a gateway directly does
  the repository's job itself.
- **Don't rename errors.** The API's codes are already namespaced by domain (`Aco/Folder/NotFound`).
  A repository returns the gateway's error as it is; it never changes the `code` or drops `data`.
- **Domain error classes use the API's codes.** Declare them in the domain's `errors.ts`
  (`FolderNotFoundError` with `code = "Aco/Folder/NotFound"`) and list them in the feature's
  `IXxxErrors` interface, together with `gateway: GatewayError`. Export the errors interface of every
  exported use case, so an extension can add its own errors with module augmentation.
- **Read errors with `error.is(code)`**, never `instanceof`: an error the API sent is a
  `GatewayError` at runtime, whatever class describes its code.
- **A missing record is a failure.** No `Result.ok(null)`: a lookup that finds nothing fails with the
  domain's NotFound error.
- **No `try/catch` around a use case.** Presenters, hooks and components check `result.isFail()`.
  A hook that only passes a use case through returns its `Result`.
- **Synchronous getters stay plain values.** A repository method that only reads MobX state already
  in memory (`getConfig(): Config | undefined`) cannot fail and is read while rendering, so it
  returns the value. Only async (I/O) methods return `Result`.

Prior art: the folder features in `app-aco` (`packages/app-aco/src/features/folders/`).
