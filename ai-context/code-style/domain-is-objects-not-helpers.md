# Domain Is Objects, Not Helpers

`src/domain/` holds domain objects: entities, value objects, domain errors, record types and
constants. It never holds exported functions. Every rule about a domain concept (how it's
generated, parsed, validated, normalized, defaulted, converted, formatted or compared) is a method
or a static factory on the class named after that concept.

Helper functions are not a way around this anywhere in the package. A `utils.ts`, a `helpers.ts`,
or a file named after a verb (`isX.ts`, `toX.ts`, `createX.ts`, `parseX.ts`, `resolveX.ts`) that
exports logic about a domain concept is the smell. Give the concept a class instead.

```ts
// Bad — domain/userCode.ts: one concept's rules as three loose functions.
export const createUserCode = (): string => {
  /* ... */
};
export const normalizeUserCode = (input: string): string | null => {
  /* ... */
};
export const formatUserCode = (code: string): string => {
  /* ... */
};

// Callers pass a raw string around and must remember which function to call when.
const code = normalizeUserCode(input);
```

```ts
// Good — domain/UserCode.ts: the value object owns generation, parsing and display.
export class UserCode {
  private static readonly ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";
  private static readonly LENGTH = 8;

  private constructor(private readonly code: string) {}

  static generate(): UserCode {
    /* ... */
  }

  // Typed in any form (`bdfg-hjkl`, `BDFGHJKL`); `null` when it can't be a user code.
  static parse(input: string): UserCode | null {
    /* ... */
  }

  toDisplay(): string {
    return `${this.code.slice(0, 4)}-${this.code.slice(4)}`;
  }

  toString(): string {
    return this.code;
  }
}
```

The same goes for each kind of helper:

| Helper                                      | Instead                                                        |
| ------------------------------------------- | -------------------------------------------------------------- |
| `createGrant(params)`, `createRecordId()`   | `Grant.create(params)`, `RecordId.generate()`                  |
| `isGrantUsable(grant, now)`, `isExpired(…)` | `grant.isUsable(now)`, `expiry.hasPassed(now)`                 |
| `resolveScope(raw)`, `parseFormBody(body)`  | `Scope.parse(raw)`, `FormBody.parse(body)`, returning `Result` |
| `verifyS256(verifier, challenge)`           | `PkceChallenge.from(challenge).verify(verifier)`               |
| `identityEmail(profileEmail)`               | `IdentityEmail.fromProfile(profileEmail)`                      |
| `buildRedirectUrl(uri, params)`             | `RedirectUri.from(uri).withResponse(params)`                   |

Logic that isn't about a domain concept isn't domain at all. If it does I/O or reads the request
(`issuerFromRequest(headers)`, `inRootTenant(scopes, cb)`, `saveGrant(root, grant)`), it belongs
to a class behind an abstraction in `features/`, or to the repository that already owns the
records.

## What stays allowed

- An unexported function in the same file as its only user, for a purely technical step that names
  no domain concept, such as turning an unknown error into a message. See
  [no-stateless-private-methods.md](./no-stateless-private-methods.md).
- Composition steps, registration functions and entry points, which
  [one-public-function-per-file.md](./one-public-function-per-file.md) covers.

If the function's name contains a domain noun (grant, scope, token, code, key, email, redirect),
or something outside its file calls it, it is a method on that noun's class.

See the `webiny-api-architect` skill ("Value Objects for Domain Values") for the full value-object
shape: private constructor, named static factories, query methods, immutability, no DI.
