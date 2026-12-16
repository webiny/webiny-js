# Comments

Write no comments by default. Code that needs a comment to say what it does should be rewritten instead: rename, extract a named constant or a well-named private method.

Keep only:

- Lint and tool directives (`oxlint-disable…`, `@vitest-environment`, `@ts-expect-error`).
- A rare one-line "why" the code cannot express: a workaround or a load-bearing order.

Delete narration, "what" comments, `/** */` docs on exported types and planning ids (`R12`, `D4`, `QBZ-7`, "spec 4.4") everywhere, including GraphQL descriptions and user-facing strings.

Use `//` for single-line comments and `/* ... */` for multi-line comments. Always end comments with a period. Never use `/** */`.

```ts
// Good: directive with a reason.
// oxlint-disable-next-line no-await-in-loop -- one batch at a time.

// Good: a "why" the code cannot express.
// Registration order is load-bearing: scheduler decorators must wrap after the audit decorator.
```

```ts
// Bad: narrates what the code does.
// Loop over the tasks and run each one.

// Bad: planning id.
// Handles the retry case (R123, spec 4.4).

// bad: no trailing period
```
