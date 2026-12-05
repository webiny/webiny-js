/**
 * Menu identifier (slug) rules, shared by the API and the admin. Layer-neutral: no imports, so the
 * admin never pulls API runtime code.
 */
export const SLUG_PATTERN = "^[a-z0-9]+(?:-[a-z0-9]+)*$";
export const MIN_SLUG_LENGTH = 2;
export const MAX_SLUG_LENGTH = 64;
