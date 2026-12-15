export interface WbOperationResponse<TName extends string, TEnvelope> {
    websiteBuilder: Record<TName, TEnvelope>;
}
