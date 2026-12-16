export interface AcceptanceDocument {
  /** Single use: the provider rejects a token that was already spent. */
  token: string;
  /** The document the customer must read and explicitly accept. */
  permalink: string;
}

export interface AcceptanceTokens {
  acceptanceToken: AcceptanceDocument;
  personalDataAuth: AcceptanceDocument;
}
