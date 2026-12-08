# One Named Import Per Line

Only import one named import per line.

Enforced by the `webiny/one-import-per-line` oxlint rule. `yarn lint:fix` splits the declaration for you. A default or namespace import stays with the first named import. Declarations with comments or import attributes inside are reported but not fixed; split those by hand.

<!-- prettier-ignore -->
```ts
// Good
import { foo } from "./module";
import { bar } from "./module";
import { baz } from "./module";
```

<!-- prettier-ignore -->
```ts
// Bad
import { foo, bar, baz } from "./module";
```
