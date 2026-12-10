import dns from "node:dns/promises";
import net from "node:net";
import { AppError } from "./utils.js";

const MAX_URL_LENGTH = 2048;

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata.goog",
  "metadata",
  "instance-data",
]);

const BLOCKED_HOSTNAME_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".arpa",
  ".localdomain",
];

/**
 * Convert an IPv4 string to an unsigned 32-bit integer.
 */
function ipv4ToInt(ip) {
  const parts = ip.split(".").map((part) => Number.parseInt(part, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inCidr4(ipInt, baseIp, prefixLen) {
  const baseInt = ipv4ToInt(baseIp);
  if (baseInt === null) return false;
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

const PRIVATE_IPV4_CIDRS = [
  ["0.0.0.0", 8],       // Current network
  ["10.0.0.0", 8],      // Private RFC 1918
  ["100.64.0.0", 10],   // Shared / CGNAT RFC 6598
  ["127.0.0.0", 8],     // Loopback
  ["169.254.0.0", 16],  // Link-local / Cloud metadata (169.254.169.254)
  ["172.16.0.0", 12],   // Private RFC 1918
  ["192.0.0.0", 24],    // IETF protocol assignments
  ["192.0.2.0", 24],    // TEST-NET-1
  ["192.88.99.0", 24],  // 6to4 relay
  ["192.168.0.0", 16],  // Private RFC 1918
  ["198.18.0.0", 15],   // Benchmarking
  ["198.51.100.0", 24], // TEST-NET-2
  ["203.0.113.0", 24],  // TEST-NET-3
  ["224.0.0.0", 4],     // Multicast
  ["240.0.0.0", 4],     // Reserved / Broadcast
];

export function isPrivateOrReservedIpv4(ip) {
  const ipInt = ipv4ToInt(ip);
  if (ipInt === null) return true;
  return PRIVATE_IPV4_CIDRS.some(([base, prefix]) => inCidr4(ipInt, base, prefix));
}

/**
 * Expand an IPv6 address into 8 16-bit integer groups.
 */
function expandIpv6(ip) {
  const zoneIndex = ip.indexOf("%");
  const clean = zoneIndex >= 0 ? ip.slice(0, zoneIndex) : ip;
  const lower = clean.toLowerCase();

  // Handle embedded IPv4 suffix (e.g. ::ffff:127.0.0.1)
  const lastColon = lower.lastIndexOf(":");
  let working = lower;
  if (lastColon >= 0 && lower.slice(lastColon + 1).includes(".")) {
    const ipv4Part = lower.slice(lastColon + 1);
    const ipInt = ipv4ToInt(ipv4Part);
    if (ipInt === null) return null;
    const hi = ((ipInt >>> 16) & 0xffff).toString(16);
    const lo = (ipInt & 0xffff).toString(16);
    working = `${lower.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const halves = working.split("::");
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves[1] ? halves[1].split(":").filter(Boolean) : [];

  if (halves.length === 1 && left.length !== 8) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 0) return null;

  const groups = [
    ...left,
    ...Array(halves.length === 2 ? missing : 0).fill("0"),
    ...right,
  ];

  if (groups.length !== 8) return null;

  const nums = groups.map((g) => Number.parseInt(g, 16));
  if (nums.some((n) => Number.isNaN(n) || n < 0 || n > 0xffff)) return null;
  return nums;
}

export function isPrivateOrReservedIpv6(ip) {
  const groups = expandIpv6(ip);
  if (!groups) return true;

  const allZeroExceptLast =
    groups[0] === 0 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0 &&
    groups[5] === 0;

  // :: (unspecified) and ::1 (loopback)
  if (allZeroExceptLast && groups[6] === 0 && (groups[7] === 0 || groups[7] === 1)) {
    return true;
  }

  // ::ffff:0:0/96 (IPv4-mapped IPv6)
  if (
    groups[0] === 0 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0 &&
    groups[5] === 0xffff
  ) {
    const ipv4 = `${(groups[6] >> 8) & 0xff}.${groups[6] & 0xff}.${(groups[7] >> 8) & 0xff}.${groups[7] & 0xff}`;
    return isPrivateOrReservedIpv4(ipv4);
  }

  // fc00::/7 (Unique local address)
  if ((groups[0] & 0xfe00) === 0xfc00) return true;

  // fe80::/10 (Link-local)
  if ((groups[0] & 0xffc0) === 0xfe80) return true;

  // ff00::/8 (Multicast)
  if ((groups[0] & 0xff00) === 0xff00) return true;

  // 100::/64 (Discard)
  if (groups[0] === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) {
    return true;
  }

  // 2001:db8::/32 (Documentation)
  if (groups[0] === 0x2001 && groups[1] === 0x0db8) return true;

  return false;
}

export function isPrivateOrReservedIp(ip) {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateOrReservedIpv4(ip);
  if (version === 6) return isPrivateOrReservedIpv6(ip);
  return true;
}

/**
 * Parse, validate, and normalize a user-supplied URL.
 * Returns a normalized URL string and parsed URL object.
 */
export function validateAndNormalizeUrl(rawUrl) {
  if (typeof rawUrl !== "string") {
    throw new AppError(400, "INVALID_URL", "Please provide a valid webpage URL.");
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new AppError(400, "EMPTY_URL", "Please enter a webpage URL to summarize.");
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    throw new AppError(400, "URL_TOO_LONG", "The URL is too long. Please use a shorter URL.");
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError(
      400,
      "INVALID_URL",
      "Invalid URL format. Please include http:// or https:// (for example, https://example.com/article)."
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError(
      400,
      "UNSUPPORTED_PROTOCOL",
      "Only HTTP and HTTPS URLs are supported."
    );
  }

  if (parsed.username || parsed.password) {
    throw new AppError(
      400,
      "INVALID_URL",
      "URLs containing embedded credentials are not allowed."
    );
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new AppError(400, "INVALID_URL", "The URL is missing a valid hostname.");
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    throw new AppError(
      400,
      "BLOCKED_HOST",
      "Access to local or internal network addresses is not permitted."
    );
  }

  // Strip IPv6 brackets if present when checking IP literals
  const bareHost = hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1)
    : hostname;

  if (net.isIP(bareHost)) {
    if (isPrivateOrReservedIp(bareHost)) {
      throw new AppError(
        400,
        "BLOCKED_IP",
        "Access to private, loopback, or reserved IP addresses is not permitted."
      );
    }
  }

  // Normalize URL for deterministic caching
  parsed.hash = "";
  if (
    (parsed.protocol === "http:" && parsed.port === "80") ||
    (parsed.protocol === "https:" && parsed.port === "443")
  ) {
    parsed.port = "";
  }

  return {
    normalizedUrl: parsed.toString(),
    parsedUrl: parsed,
  };
}

/**
 * Resolve DNS for a hostname and verify every returned IP is public.
 * Returns the list of validated records for pinned connections.
 */
export async function resolveAndValidateHost(hostname) {
  const bareHost = hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1)
    : hostname;

  const literalFamily = net.isIP(bareHost);
  if (literalFamily) {
    if (isPrivateOrReservedIp(bareHost)) {
      throw new AppError(
        400,
        "BLOCKED_IP",
        "Access to private, loopback, or reserved IP addresses is not permitted."
      );
    }
    return [{ address: bareHost, family: literalFamily }];
  }

  let records;
  try {
    records = await dns.lookup(bareHost, { all: true, verbatim: true });
  } catch {
    throw new AppError(
      422,
      "DNS_LOOKUP_FAILED",
      "Could not resolve the website address. Please check the URL and try again."
    );
  }

  if (!records || records.length === 0) {
    throw new AppError(
      422,
      "DNS_LOOKUP_FAILED",
      "Could not resolve the website address."
    );
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new AppError(
        400,
        "BLOCKED_IP",
        "This URL resolves to a private or restricted network address and cannot be accessed."
      );
    }
  }

  return records;
}
