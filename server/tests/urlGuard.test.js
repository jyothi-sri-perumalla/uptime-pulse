const { assertPublicUrl, isPrivateIPv4, isPrivateIPv6 } = require('../src/utils/urlGuard');

beforeEach(() => {
  process.env.ALLOW_PRIVATE_URLS = 'false';
});

describe('isPrivateIPv4', () => {
  test.each([
    ['127.0.0.1', true],
    ['10.1.2.3', true],
    ['192.168.1.10', true],
    ['169.254.169.254', true], // cloud metadata address
    ['172.16.0.1', true],
    ['172.31.255.255', true],
    ['100.64.0.1', true],
    ['0.0.0.0', true],
    ['172.15.0.1', false],
    ['172.32.0.1', false],
    ['100.63.0.1', false],
    ['8.8.8.8', false],
    ['1.1.1.1', false],
  ])('%s -> %s', (ip, expected) => {
    expect(isPrivateIPv4(ip)).toBe(expected);
  });
});

describe('isPrivateIPv6', () => {
  test.each([
    ['::1', true],
    ['fe80::1', true],
    ['fd12:3456::1', true],
    ['::ffff:127.0.0.1', true],
    ['2606:4700:4700::1111', false],
  ])('%s -> %s', (ip, expected) => {
    expect(isPrivateIPv6(ip)).toBe(expected);
  });
});

describe('assertPublicUrl', () => {
  test.each([
    ['http://127.0.0.1', 'private or internal'],
    ['http://169.254.169.254/latest/meta-data', 'private or internal'],
    ['http://[::1]/', 'private or internal'],
    ['http://10.0.0.5:8080', 'private or internal'],
    ['ftp://example.com', 'Only http and https'],
    ['not a url', 'Invalid URL'],
    ['http://user:pass@8.8.8.8', 'credentials'],
  ])('rejects %s', async (url, message) => {
    await expect(assertPublicUrl(url)).rejects.toThrow(message);
  });

  test('accepts a public IP address and returns a parsed URL', async () => {
    const url = await assertPublicUrl('https://8.8.8.8/path');
    expect(url.hostname).toBe('8.8.8.8');
  });

  test('allows private addresses only when ALLOW_PRIVATE_URLS is true', async () => {
    process.env.ALLOW_PRIVATE_URLS = 'true';
    await expect(assertPublicUrl('http://127.0.0.1:3000')).resolves.toBeInstanceOf(URL);
  });
});
