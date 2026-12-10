# Style Admin Components With Tailwind

Style admin UI with Tailwind utility classes on the elements, using the admin-ui design tokens (`p-md`, `gap-sm`, `text-md`, `bg-neutral-subtle`, `border-neutral-dimmed`, `text-neutral-muted`, `rounded-lg`, `shadow-sm`). Don't write CSS rules for a component: no stylesheet strings injected into `document.head`, no `.css` file next to the component, no `style={{ ... }}` for anything a class can do.

- Use the admin-ui tokens, not raw values. `p-md`, not `p-[16px]`; `text-neutral-muted`, not `text-[#6b7280]` or `var(--color-neutral-500)`. An arbitrary value (`max-h-[220px]`) is fine only where no token exists.
- Prefer an admin-ui component (`Button`, `Tooltip`, `Text`, `Avatar`, `Alert`) over styling a raw element to look like one.
- State that CSS would express with descendant selectors uses Tailwind variants: `group` / named groups (`group/msg`, `group-hover/msg:hidden`), `data-[state=open]:`, `aria-pressed:`, `focus-within:`.
- Conditional classes go through `cn()` (see [compose-css-class-names.md](./compose-css-class-names.md)).
- Tailwind compiles classes from Webiny packages too: the admin build scans `node_modules/@webiny`, so a class in any `@webiny/*` package's code works.

```tsx
// Good
<div className={"flex items-center gap-sm px-md py-sm-plus border-b-sm border-neutral-dimmed"}>
  <span className={cn("text-sm text-neutral-muted", isActive && "text-neutral-primary")}>
    {label}
  </span>
</div>
```

```tsx
// Bad
const CSS = `.my-panel__header { display:flex; gap:8px; padding:10px 16px; }`;
document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));

<div className="my-panel__header" style={{ borderBottom: "1px solid var(--color-neutral-200)" }}>
```
