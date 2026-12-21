import { expect, test, type Page } from '@playwright/test';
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
