/*
 * The contract between the API and Admin for the upload request errors Admin's upload page reacts
 * to. The API returns them; Admin receives them unchanged as a `DomainError` with the same code,
 * and recognizes them with `error.is(code)`.
 *
 * Nothing here may import from `api/` or `admin/`.
 */

export const FILE_UPLOAD_REQUEST_NOT_FOUND = "Mcp/FileUploadRequest/NotFound" as const;
export const FILE_UPLOAD_REQUEST_CLOSED = "Mcp/FileUploadRequest/Closed" as const;
export const FILE_UPLOAD_REQUEST_WRONG_TENANT = "Mcp/FileUploadRequest/WrongTenant" as const;
