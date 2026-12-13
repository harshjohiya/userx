export const observerMessages = {
  READY: 'Observer connected. The JSON collection is readable and the synthetic marker is absent.',
  CREDENTIAL_MISSING: 'The observer credential is missing from the UserX server environment. Start UserX from the launcher that sets it.',
  CREDENTIAL_INVALID: 'The server-side observer credential is invalid. Check its configuration, application origin, and cookie name.',
  AUTH_REJECTED: 'The API rejected authentication. Check that the observer session is current and can read this endpoint.',
  REDIRECT: 'The API redirected the read. Use the direct JSON endpoint and check observer authentication.',
  HTTP_ERROR: 'The API returned an unsuccessful response. Check the read path and application health.',
  CONTENT_TYPE: 'The endpoint did not return a JSON content type. Check the API path and whether it returned a sign-in page.',
  INVALID_JSON: 'The endpoint returned invalid JSON. Check the configured API response.',
  COLLECTION_INVALID: 'The response must contain an array of at most 1,000 records. Check the JSON array property and use a scoped endpoint.',
  MARKER_FIELD_INVALID: 'The configured marker field must be a string on every returned record. Check the field name and response structure.',
  MARKER_PRESENT: 'The synthetic marker already exists. Use a fresh marker or an empty isolated fixture before you write.',
  TIMEOUT: 'The read timed out. Check application health and use a responsive, scoped endpoint.',
  RESPONSE_LIMIT: 'The response exceeded the read limits or used unsupported compression. Use a smaller JSON response without compression.',
  ORIGIN_BLOCKED: 'The observer origin was blocked. Check the approved local or HTTPS staging address.',
  CONNECTION_FAILED: 'UserX could not connect to the saved-state API. Check that the application and endpoint are reachable from the server.',
};

export type ObserverCode = keyof typeof observerMessages;
