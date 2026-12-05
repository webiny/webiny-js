# Deployed environment seed for the menu list

`seedMenuListStates.ts` creates navigation menus on a deployed environment so the menu list
(plans 7a to 7e) can be checked in the browser and reviewed by the designer. CI has no
deployed environment: the API is verified by the tests in `__tests__`, not by this script. The
file is not a `*.test.ts`, so the test runner never picks it up, and it is not shipped (the
package builds `src` only).

**It must never hold a URL, an API key or any other credential.** Both come from the environment.

## Prerequisites

- A deployed API and Admin with the `navigationMenus` feature flag.
- An API key with navigation menus full access and the languages used below (`en`, `de`, `fr`).

## Run

```bash
WEBINY_API_URL=<graphql url> WEBINY_API_KEY=<key> \
  yarn tsx packages/navigation-menus/__tests__/deployed/seedMenuListStates.ts [--prefix <p>]
```

The script exits with a message when either variable is missing. Every title and slug starts with
the prefix (default `seed-<timestamp>`, lowercase letters, digits and dashes for `--prefix`), so
runs do not collide. It prints the menu ids it creates.

## States

Find each one in the list by the prefix (search box).

| Title                               | State                                                           |
| ----------------------------------- | --------------------------------------------------------------- |
| `<prefix> Root with copies`         | A root with two language copies (`de`, `fr`); expand / collapse |
| `<prefix> Changes pending (edited)` | Published, with a newer draft (`changesPending`)                |
| `<prefix> Languageless`             | A menu without a language                                       |
| `<prefix> Plain draft`              | A draft that was never published                                |
| `<prefix> Entry list` (optional)    | See below                                                       |

### Needs attention (`queryInvalid`), optional

The API rejects an invalid entry list query on save (the tree validator calls the node type's
`validate`), so a script cannot create one directly. Pass an existing navigation-enabled CMS
model and one of its text fields (the list filters on it with a text value):

```bash
... seedMenuListStates.ts --list-model <modelId> --list-field <fieldId>
```

Give both flags or neither: one alone stops the script with a message.

The script publishes a menu with an entry list filtered by that field. Remove the field from the
model in the Admin; the menu rebuilds and the row turns "Needs attention".

## Not seedable, covered by tests

- A failed language: `buildErrors[menuId]` is written only when a build throws or its save
  fails, or for same-language losers (`BuildGroupTask.ts`, Task 4 test).
- A duplicating group: `duplicateMenuGroup` finishes on a deployed environment before a script
  can observe it, and stopping it is not in the public API (Task 4 test).
- A slug conflict: `createMenu` rejects a taken slug; the conflict is set only when another group
  holds the build key (`BuildGroupTask.ts`, Task 4 test).

## Clean up

Delete the seeded menus by prefix in the list: delete the copies first, then the roots.
