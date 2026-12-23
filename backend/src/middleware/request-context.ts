import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { runWithRequestId } from '../logging/request-context.js';

export const REQUEST_ID_HEADER = 'X-Request-Id';

/**
 * Accept a caller-supplied id only if it is short and made of harmless characters. The value is
 * echoed in a response header and written into every log line, so an unchecked one would allow
 * header/log injection (newlines) or log flooding (huge values).
 */
const VALID_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

export const requestContext: RequestHandler = (req, res, next) => {
  const inbound = req.get(REQUEST_ID_HEADER);
  const requestId =
    inbound !== undefined && VALID_REQUEST_ID.test(inbound) ? inbound : randomUUID();
  res.set(REQUEST_ID_HEADER, requestId);
  // Everything downstream of next() runs inside this context, including awaited service calls.
  runWithRequestId(requestId, next);
};
