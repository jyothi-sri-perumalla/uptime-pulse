const dns = require('dns').promises;
const net = require('net');
const AppError = require('./AppError');

// SSRF protection: the server fetches URLs that users type in, so we must make
// sure those URLs cannot point at the server's own machine or internal network.
function isPrivateIPv4(ip) {
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local, includes cloud metadata 169.254.169.254
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224 // multicast and reserved
  );
}

function isPrivateIPv6(ip) {
  const l = ip.toLowerCase();
  return (
    l === '::1' ||
    l === '::' ||
    l.startsWith('fe80') ||
    l.startsWith('fc') ||
    l.startsWith('fd') ||
    l.startsWith('::ffff:') // IPv4-mapped: rejected to stay on the safe side
  );
}

function isPrivateAddress(address) {
  return net.isIP(address) === 4 ? isPrivateIPv4(address) : isPrivateIPv6(address);
}

async function assertPublicUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new AppError('Invalid URL', 400);
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new AppError('Only http and https URLs are allowed', 400);
  }
  if (url.username || url.password) {
    throw new AppError('URLs with embedded credentials are not allowed', 400);
  }
  if (process.env.ALLOW_PRIVATE_URLS === 'true') return url;

  const host = url.hostname.replace(/^\[|\]$/g, '');
  let addresses;
  if (net.isIP(host)) {
    addresses = [{ address: host }];
  } else {
    try {
      addresses = await dns.lookup(host, { all: true });
    } catch {
      throw new AppError('Could not resolve the host name', 400);
    }
  }
  if (addresses.some((a) => isPrivateAddress(a.address))) {
    throw new AppError('URL points to a private or internal address', 400);
  }
  return url;
}

module.exports = { assertPublicUrl, isPrivateIPv4, isPrivateIPv6 };
