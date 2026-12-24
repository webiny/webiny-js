# Navigation menus 24: searchable JSON ranges on OpenSearch

Found on 2026-12-24 when the tests of the changed CMS packages ran on OpenSearch after the rebase. Read `ai-context/code-style` first; tests to a minimum; comments never cite plans.

## Problem

`ebfb88c7ea` (#6417, on `next`) made the range operators (`gt`, `gte`, `lt`, `lte`, `between`, `not_between`) query `path` instead of `basePath`. For a text field that is the `keyword` copy, which is right for strings.

`SearchableJsonFilter` (added by this branch) passes its leaves to these operators, and the path of a searchable JSON key always ends in `.keyword`. Numbers have no `keyword` copy, so on OpenSearch `info: { age_gte: 30 }` finds nothing and `age_not_gte` finds everything.

Failing now: four tests in `packages/api-headless-cms/__tests__/contentAPI/fields/searchableJson.read.test.ts` (OpenSearch) and two in `packages/api-headless-cms-ddb-es/__tests__/filtering/searchableJson.test.ts`.

## Task 1: `fix(api-headless-cms-utils-os): searchable JSON number ranges find entries`

Only `SearchableJsonFilter.ts` changes; the shared operators stay as they are.

- A range leaf with only numbers is applied with `field: { ...field, keyword: false }`, which `hasKeyword` already supports, so the operator gets the plain path.
- Every other leaf stays as it is, including `between` with a number and a string.

Tests: none new. The six failing tests pass again.

## Not in this plan

- ISO dates inside searchable JSON on OpenSearch. OpenSearch maps them as dates, without a `keyword` copy, so every operator misses them (`eq`, `in`, `contains`, `startsWith` and ranges). A fix for ranges alone would be half a solution; the full one is a mapping change with a reindex. Reported to the user.
- Seven tests in `packages/api-headless-cms-ddb-es/__tests__/filtering.test.ts` fail for the same reason (`id_gt: 50` on a text field). This branch changes neither that test nor the operators, so they belong to `next`: report them to the user.

## Close out

The two files on OpenSearch, types, commit checks, scoped review, build, deploy `api` to dev.

## Status (done)

- `1b4b52e7de`. The six failing tests pass on OpenSearch; build and lint fine. The plan was reviewed by a subagent, the diff by the main session.
- `api` deployed to dev, but dev runs without OpenSearch, so the tests are the only proof of this fix.
