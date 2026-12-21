import { describe, expect, it } from 'vitest';
import { MAX_MESSAGE_BYTES } from '../../protocol';
import { MemoryNetwork } from './memory-transport';

function inbox(t: { onMessage: (l: (s: string) => void) => unknown }): string[] {
  const got: string[] = [];
  t.onMessage((m) => got.push(m));
  return got;
}

describe('MemoryTransport', () => {
  it('starts open and delivers messages in order, only after a flush', () => {
    const net = new MemoryNetwork();
    const [a, b] = net.pair();
    const got = inbox(b);
    expect(a.state).toBe('open');
    expect(a.send('one').ok).toBe(true);
    a.send('two');
    expect(got).toEqual([]);
    net.flush();
    expect(got).toEqual(['one', 'two']);
  });

  it('is bidirectional and delivers messages sent while handling a message', () => {
    const net = new MemoryNetwork();
    const [a, b] = net.pair();
    const atA = inbox(a);
    b.onMessage((m) => b.send(`echo ${m}`));
    a.send('hi');
    net.flush();
    expect(atA).toEqual(['echo hi']);
  });

  it('applies latency in virtual time and keeps order', () => {
    const net = new MemoryNetwork({ latencyMs: 50 });
    const [a, b] = net.pair();
    const got = inbox(b);
    a.send('x');
    net.advance(49);
    expect(got).toEqual([]);
    a.send('y');
    net.advance(1);
    expect(got).toEqual(['x']);
    net.advance(50);
    expect(got).toEqual(['x', 'y']);
    expect(net.pending).toBe(0);
  });

  it('can drop messages deterministically', () => {
    const net = new MemoryNetwork({ drop: (_t, i) => i % 2 === 1 });
    const [a, b] = net.pair();
    const got = inbox(b);
    for (const m of ['0', '1', '2', '3']) a.send(m);
    net.flush();
    expect(got).toEqual(['0', '2']);
  });

  it('refuses oversize messages (by UTF-8 bytes) and sends after close', () => {
    const net = new MemoryNetwork();
    const [a, b] = net.pair();
    const big = a.send('x'.repeat(MAX_MESSAGE_BYTES + 1));
    expect(!big.ok && big.error).toEqual({ kind: 'too_large', bytes: MAX_MESSAGE_BYTES + 1 });
    expect(a.send('€'.repeat(6000)).ok).toBe(false);
    expect(a.send('x'.repeat(MAX_MESSAGE_BYTES)).ok).toBe(true);
    b.close();
    const closed = a.send('late');
    expect(!closed.ok && closed.error).toEqual({ kind: 'not_open', state: 'closed' });
  });

  it('closing tells the other side once and drops what was in flight', () => {
    const net = new MemoryNetwork({ latencyMs: 10 });
    const [a, b] = net.pair();
    const states: string[] = [];
    b.onState((s) => states.push(s));
    const got = inbox(b);
    a.send('in flight');
    a.close();
    a.close();
    net.advance(100);
    expect(states).toEqual(['closed']);
    expect(got).toEqual([]);
    expect(b.state).toBe('closed');
  });

  it('can be marked unstable and back, and still sends while unstable', () => {
    const net = new MemoryNetwork();
    const [a, b] = net.pair();
    const states: string[] = [];
    a.onState((s) => states.push(s));
    a.setUnstable(true);
    expect(a.send('still works').ok).toBe(true);
    a.setUnstable(false);
    expect(states).toEqual(['unstable', 'open']);
    const got = inbox(b);
    net.flush();
    expect(got).toEqual(['still works']);
  });

  it('unsubscribe stops delivery', () => {
    const net = new MemoryNetwork();
    const [a, b] = net.pair();
    const got: string[] = [];
    const off = b.onMessage((m) => got.push(m));
    a.send('1');
    net.flush();
    off();
    a.send('2');
    net.flush();
    expect(got).toEqual(['1']);
  });
});
