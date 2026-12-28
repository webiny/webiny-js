/*
 * No imports: the project config (`<Infra.Core.PlanetScale />`) and the API's runtime both read it.
 */

/**
 * The name of PlanetScale's SQL connection type: what each PlanetScale storage's
 * `SqlConnectionType/<storage id>` build param holds, and what the API's `PlanetScaleConnectionType`
 * answers to.
 */
export const PLANETSCALE_CONNECTION_TYPE = "planetscale";
