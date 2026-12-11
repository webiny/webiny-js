/** Opens the navigation settings of a scope id ("global" or "language:<code>"); null: no link. */
export type OpenSettingsLevel = ((scopeId: string) => void) | null;
