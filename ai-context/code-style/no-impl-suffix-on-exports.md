# No `Impl` Suffix On Exports

Never put `Impl`, `Implementation` or a similar suffix on an exported name or a file name. The
exported implementation has the plain name. The class behind it is internal to the file, so it takes
the `Impl` suffix.

```ts
// Bad: the names are swapped, so everyone who registers it has to write `Impl`.
class GetEntryResolver implements CoreGraphQLSchemaFactory.Interface {
  // ...
}

export const GetEntryResolverImpl = CoreGraphQLSchemaFactory.createImplementation({
  implementation: GetEntryResolver,
  dependencies: []
});
```

```ts
// Good
class GetEntryResolverImpl implements CoreGraphQLSchemaFactory.Interface {
  // ...
}

export const GetEntryResolver = CoreGraphQLSchemaFactory.createImplementation({
  implementation: GetEntryResolverImpl,
  dependencies: []
});
```

When the abstraction has the same name as the implementation, alias the abstraction, never the
implementation:

```ts
import { GetEntryUseCase as GetEntryUseCaseAbstraction } from "./abstractions.js";

export const GetEntryUseCase = GetEntryUseCaseAbstraction.createImplementation({
  implementation: GetEntryUseCaseImpl,
  dependencies: []
});
```
