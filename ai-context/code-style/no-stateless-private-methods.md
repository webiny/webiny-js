# No Stateless Private Methods

A private method that never reads `this` is a plain function wearing a method's clothes. Don't turn
it into a module-level function: [no-free-standing-helpers.md](./no-free-standing-helpers.md) rules
that out. Move it onto the concept it is about instead: usually a `static` factory or a method on a
domain object or error class.

The class body should then contain only what actually needs instance state, usually the constructor
and the operations the abstraction promises. That is what makes a class worth reading: a reader can
tell at a glance which code depends on the object's state.

```ts
// Bad — `toError` touches no instance state, so `this.` is noise and the class body is padded.
class ApiStreamClientImpl implements ApiStreamClient.Interface {
  async execute(params: ApiStreamClient.Request): Promise<ApiStreamClient.Response> {
    // ...
    throw await this.toError(response);
  }

  private async toError(response: Response): Promise<ApiStreamRequestError> {
    // ...
  }
}
```

```ts
// Also bad — a free-standing helper next to the class.
async function toRequestError(response: Response): Promise<ApiStreamRequestError> {
  // ...
}
```

```ts
// Good — building the error from a response is the error's own factory.
class ApiStreamRequestError extends Error {
  static async fromResponse(response: Response): Promise<ApiStreamRequestError> {
    // ...
  }
}

class ApiStreamClientImpl implements ApiStreamClient.Interface {
  async execute(params: ApiStreamClient.Request): Promise<ApiStreamClient.Response> {
    // ...
    throw await ApiStreamRequestError.fromResponse(response);
  }
}
```

Keep it a private method when it genuinely reads or mutates instance state (it uses an injected
dependency, like `PublishPageUseCase.publishErrorEvent` uses the `EventPublisher`), or when it exists
to be overridden by a subclass. A `private static` is fine when the step only makes sense inside
that class's own process (`BulkItem.runInSlot`).

A rule about a domain concept (a grant's validity, a code's format, a scope's parsing) goes on that
concept's value object or entity in `domain/`. See the `webiny-api-architect` skill ("A `domain/`
folder of exported functions").
