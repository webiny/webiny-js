export interface CmsOperationResponse<TName extends string, TEnvelope> {
    cms: Record<TName, TEnvelope>;
}
