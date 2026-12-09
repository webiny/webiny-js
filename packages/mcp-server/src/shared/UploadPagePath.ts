// Where Admin's upload page is: `<admin>/mcp/upload/<request id>`. The API links to it,
// Admin routes to it and returns to it after a tenant switch or a sign-in.
const BASE = "/mcp/upload";

export class UploadPagePath {
    // The router's pattern for the page.
    public static readonly ROUTE_PATTERN = `${BASE}/:id`;
    // What every upload page's path starts with (for matching a path, not building one).
    public static readonly PREFIX = `${BASE}/`;

    private constructor(private readonly path: string) {}

    public static forRequest(requestId: string): UploadPagePath {
        return new UploadPagePath(`${BASE}/${encodeURIComponent(requestId)}`);
    }

    public toString(): string {
        return this.path;
    }
}
