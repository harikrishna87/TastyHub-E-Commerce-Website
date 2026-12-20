const requestedWithHeader = import.meta.env.VITE_REQUESTED_WITH_HEADER?.trim();
const requestedWithValue = import.meta.env.VITE_REQUESTED_WITH_VALUE?.trim();
const clientHeader = import.meta.env.VITE_CLIENT_HEADER?.trim();
const clientHeaderValue = import.meta.env.VITE_CLIENT_HEADER_VALUE?.trim();
const requestIdHeader = import.meta.env.VITE_REQUEST_ID_HEADER?.trim();

export const getSecurityHeaders = (includeRequestId = false): Record<string, string> => {
  const headers: Record<string, string> = {};
  if (requestedWithHeader && requestedWithValue) {
    headers[requestedWithHeader] = requestedWithValue;
  }
  if (clientHeader && clientHeaderValue) {
    headers[clientHeader] = clientHeaderValue;
  }
  if (includeRequestId && requestIdHeader && typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    headers[requestIdHeader] = crypto.randomUUID();
  }
  return headers;
};

export const getJsonSecurityHeaders = (includeRequestId = false): Record<string, string> => ({
  'Content-Type': 'application/json',
  ...getSecurityHeaders(includeRequestId),
});
