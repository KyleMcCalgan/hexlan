import { chromium, expect, test, type Page } from '@playwright/test';
import { build } from 'vite';
import type { LoopbackSummary } from './support/webrtc-entry';

/**
 * Real WebRTC, same page, same machine. This proves our PeerLink and the signalling codec work with
 * the browser's own RTCPeerConnection (the rebuilt SDP is accepted, the negotiated data channel
 * opens, messages up to 16 KiB pass, and a close propagates). It does NOT prove anything about
 * phones, hotspots or Wi-Fi: those need the device matrix (docs/09-testing-and-quality/real-device-testing.md).
 */
let bundle = '';

test.beforeAll(async () => {
  const out = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      minify: false,
      lib: { entry: 'tests/e2e/support/webrtc-entry.ts', formats: ['iife'], name: 'HexlanE2E' },
    },
  });
  const outputs = Array.isArray(out) ? out : [out];
  const first = outputs.flatMap((o) => ('output' in o ? o.output : []))[0];
  if (first?.type !== 'chunk') throw new Error('bundle failed');
  bundle = first.code;
});

async function run(page: Page): Promise<LoopbackSummary> {
  await page.goto('about:blank');
  await page.addScriptTag({ content: bundle });
  return page.evaluate(() =>
    (window as unknown as { runLoopback: () => Promise<LoopbackSummary> }).runLoopback(),
  );
}

test('PeerLink connects two real peer connections through the compact codec and the text form', async ({
  page,
}, info) => {
  await page.goto('about:blank');
  const hasWebRtc = await page.evaluate(() => typeof RTCPeerConnection !== 'undefined');
  // The Playwright WebKit build for Windows has no WebRTC at all; Linux and macOS builds do.
  test.skip(!hasWebRtc, `${info.project.name} in this environment has no RTCPeerConnection`);
  const s = await run(page);
  info.annotations.push({ type: 'summary', description: JSON.stringify(s) });
  expect(s.offerBytes).toBeGreaterThan(0);
  expect(s.offerBytes).toBeLessThanOrEqual(120);
  expect(s.answerBytes).toBeGreaterThan(0);
  expect(s.offerCandidateKinds.length).toBeGreaterThan(0);
  expect(s.codesMatch).toBe(true);
  expect(s.echoOk).toBe(true);
  expect(s.bigMessageOk).toBe(true);
  expect(s.closePropagated).toBe(true);
});

// With camera permission Chrome shows real addresses and lists TCP candidates too, which is what
// pairing mode produces on a real device. The default test browser has neither a camera nor that.
test('PeerLink still connects when the browser may show real addresses (camera allowed)', async ({
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'uses Chromium camera flags');
  const browser = await chromium.launch({
    channel: 'chromium',
    args: ['--use-fake-device-for-media-stream'],
  });
  const context = await browser.newContext({ permissions: ['camera'] });
  const page = await context.newPage();
  await page.goto(new URL('/__ping', baseURL).href);
  await page.evaluate(() => navigator.mediaDevices.getUserMedia({ video: true }));
  await page.addScriptTag({ content: bundle });
  const s = await page.evaluate(() =>
    (window as unknown as { runLoopback: () => Promise<LoopbackSummary> }).runLoopback(),
  );
  expect(s.offerCandidateKinds).toContain('ipv4');
  expect(s.echoOk).toBe(true);
  await browser.close();
});

// What an iPhone ran into (PF-30): the browser gives up after 15 s, and Chromium's link was closed 10 s after that.
test('a player gets in although the host is slow to scan the answer', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'chromium', 'uses Chromium camera flags');
  test.setTimeout(70_000);
  const browser = await chromium.launch({
    channel: 'chromium',
    args: ['--use-fake-device-for-media-stream'],
  });
  const context = await browser.newContext({ permissions: ['camera'] });
  const page = await context.newPage();
  await page.goto(new URL('/__ping', baseURL).href);
  await page.evaluate(() => navigator.mediaDevices.getUserMedia({ video: true }));
  await page.addScriptTag({ content: bundle });
  const report = await page.evaluate(() =>
    (window as unknown as { runSlowAnswer: (ms: number) => Promise<string[]> }).runSlowAnswer(
      28_000,
    ),
  );
  expect(report.join('\n')).toMatch(/ice (disconnected|failed)/);
  expect(report.at(-2)).toContain('channel open');
  // The browser's own numbers.
  expect(report.at(-1)).toMatch(/checks: [1-9]\d* sent, \d+ answered, \d+ heard/);
  await browser.close();
});
