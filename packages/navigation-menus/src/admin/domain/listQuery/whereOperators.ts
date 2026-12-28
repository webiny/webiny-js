/*
 * A copy of the server's where-key operator list (`navigation-menus-cms` `parseWhereKey.ts`),
 * longest first, so `not_contains` wins over `contains`. Admin code never imports API code.
 */
export const WHERE_OPERATORS = [
    "not_startsWith",
    "not_contains",
    "not_between",
    "startsWith",
    "contains",
    "between",
    "not_in",
    "not",
    "lte",
    "gte",
    "lt",
    "gt",
    "in"
];
