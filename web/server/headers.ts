/** Where the page of a deployment asks for things, besides this site. */
interface Network { rpc?: string; friendbot?: string; history?: string }

/** The page talks to this site and to the network of its deployment. A script that got in could not fetch from, or post to, anyone else. It could still open another page. */
const policy = ({ rpc, friendbot, history }: Network) => [
  "default-src 'self'",
  `connect-src ${["'self'", rpc, friendbot, history].filter(Boolean).join(' ')}`,
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  // Nobody may show NESTRA inside another page to trick a person into tapping.
  "frame-ancestors 'none'",
].join('; ')

/** The page asks for a fingerprint, copies links and opens the phone's share menu. It never uses the second list, so nobody can turn that on from inside it. */
const PERMISSIONS = [
  ...['publickey-credentials-create', 'publickey-credentials-get', 'clipboard-write', 'web-share'].map((used) => `${used}=(self)`),
  ...['camera', 'microphone', 'display-capture', 'geolocation', 'payment', 'usb'].map((never) => `${never}=()`),
].join(', ')

/** What the published site says with every answer. HTTPS for ever is not here because Vercel already adds it. */
export const headersFor = (network: Network): Record<string, string> => ({
  'content-security-policy': policy(network),
  // The same as frame-ancestors, for browsers so old that they do not know it.
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': PERMISSIONS,
})
