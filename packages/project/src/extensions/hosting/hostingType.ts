export type HostingType = "aws" | "standalone" | "cloudflare";

/*
 * What an extension definition declares in `tags.hosting`: the hosting type it works in, a list of
 * them, or "all" for every hosting type.
 */
export type ExtensionHosting = HostingType | readonly HostingType[] | "all";
