/** Close code sent when the other side went away without a close frame, or the upstream connection failed. */
export const CLOSE_INTERNAL_ERROR = 1011;
const CLOSE_NORMAL = 1000;
/** Close code sent when one side cannot keep up with the other (a relay buffer is full): the client may reconnect. */
export const CLOSE_TRY_AGAIN_LATER = 1013;

/**
 * The close code to relay to one side of the proxy when the other side closed with `code`. Codes an endpoint may not
 * send itself (RFC 6455 §7.4.1: 1004 to 1006 and 1015 are reserved, 1016 to 2999 unassigned) become 1000 when the
 * closure was clean (1005, no status) and 1011 otherwise.
 */
export function relayCloseCode(code: number): number {
    if (code === CLOSE_NORMAL || (code >= 3000 && code <= 4999)) {
        return code;
    }
    if (code >= 1001 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006) {
        return code;
    }
    return code === 1005 ? CLOSE_NORMAL : CLOSE_INTERNAL_ERROR;
}
