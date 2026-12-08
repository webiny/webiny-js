# No Free-Standing Helper Functions

Logic lives on the class that carries the process, or on the domain object it is about. Don't write
a free-standing helper (`toX`, `runForEachX`, `publishXSafely`, `describeX`) that a class calls to
do part of its job.

A helper floating next to the code that uses it has no owner: nothing says which process it belongs
to, so it gets copied into every package that needs it (`toBulkActionResults` once had three copies),
or it grows into a shared util that callers reach for without knowing what it assumes.

```ts
// Bad — a helper builds the dialog's rows, and every presenter keeps its own copy of it.
function toBulkActionResults(pages: Page[], items: Item[], success: string) {
  return items.map((item, index) => ({ title: pages[index].title /* ... */ }));
}
```

```ts
// Good — the rows are a domain object, so building one is its own factory.
export class BulkActionResult {
  static fromOutcome(targets: BulkActionTarget[], outcome: Result<Item[], BaseError>, messages) {
    // ...
  }
}

// The bulk use case's items are a domain object too, and running them is part of it.
const items = await BulkItem.collect(params.ids, id => this.repository.execute({ id }));
```

Where the logic goes:

- **It is part of a process** (publishing an event without letting a handler throw, running items
  with a concurrency limit): a method on the class that carries that process. A `private` method when
  only that class runs it (`PublishPageUseCase.publishErrorEvent`); a `static` on the class when it
  creates or runs instances of that class (`BulkItem.collect`).
- **It turns or reads a value of a concept** (building a row, describing an error's issues): a
  `static` factory or a method on that concept's class (`BulkActionResult.fromOutcome`,
  `PublishValidationFailedError.describeIssues`). If the concept has no class yet, give it one.
- **The same two lines in several classes** are fine. Write them in each class; don't pull them out
  into a helper just to share them.

Not covered by this rule: composition steps, registration functions and entry points
([one-public-function-per-file.md](./one-public-function-per-file.md)), React components and hooks,
and existing utils packages. Don't add new functions to a utils package for something one feature
needs: put it on that feature's class.
