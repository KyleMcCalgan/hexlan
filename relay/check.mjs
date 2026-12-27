// Checks the real relay, running locally: npm run check. Starts it, talks to it as a host and as players would.
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const PORT = 8799;
const ORIGIN = 'http://localhost:5173';
const KEY = 'k'.repeat(22);
let failed = 0;
const check = (name, good) => {
  if (!good) failed += 1;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${name}`);
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** A connection with everything it has heard, and the code it was closed with. */
function connect(path, protocols = [], origin = ORIGIN) {
  const socket = new WebSocket(`ws://127.0.0.1:${PORT}/v1/${path}`, {
    protocols,
    headers: { Origin: origin },
  });
  const it = { socket, heard: [], closed: null, send: (text) => socket.send(text) };
  socket.onmessage = (e) => it.heard.push(e.data);
  socket.onclose = (e) => (it.closed = e.code);
  socket.onerror = () => undefined;
  return it;
}
const until = async (test) => {
  for (let i = 0; i < 100 && !test(); i += 1) await wait(50);
  return test();
};
const host = (code, key = KEY) => connect(`host/${code}`, ['hexlan-relay', key]);

const server = spawn(
  process.execPath,
  ['node_modules/wrangler/bin/wrangler.js', 'dev', '--port', String(PORT), '--ip', '127.0.0.1']
    .concat(['--persist-to', `.wrangler/check-${Date.now()}`])
    .concat(['--var', `ALLOWED_ORIGINS:${ORIGIN}`]),
  { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } },
);
let log = '';
server.stdout.on('data', (d) => (log += d));
server.stderr.on('data', (d) => (log += d));
try {
  for (let i = 0; i < 120; i += 1) {
    if (
      await fetch(`http://127.0.0.1:${PORT}/`).then(
        () => true,
        () => false,
      )
    )
      break;
    await wait(500);
  }
  const early = connect('join/AAAAAA');
  check('no such room', await until(() => early.closed === 4404));

  const ana = host('ABC234');
  check('the host is in', await until(() => ana.heard[0] === 'ok'));
  check('the protocol is confirmed', ana.socket.protocol === 'hexlan-relay');
  const ben = connect('join/ABC234');
  const cleo = connect('join/ABC234');
  check('players are in', await until(() => ben.heard[0] === 'ok' && cleo.heard[0] === 'ok'));
  await until(() => ana.heard.length === 3);
  const [b, c] = ana.heard.slice(1).map((t) => t.slice(1));
  check('every player has a number', b !== c && ana.heard[1] === `+${b}`);

  ben.send('hello: 5:x');
  await until(() => ana.heard.length === 4);
  const from = ana.heard[3]?.split(':')[0];
  check('the host hears who said it', ana.heard[3] === `${from}:hello: 5:x`);
  ana.send(`${from}:for ben\nonly`);
  check('one player hears the host', await until(() => ben.heard[1] === 'for ben\nonly'));
  check('the other does not', cleo.heard.length === 1);
  ana.send('ping');
  check('ping is answered', await until(() => ana.heard.at(-1) === 'pong'));

  const thief = host('ABC234', 'x'.repeat(22));
  check('another key does not get the room', await until(() => thief.closed === 4403));
  check('and the game goes on', ana.closed === null && ben.closed === null);

  const other = from === b ? c : b;
  ana.send(`-${other}`);
  // Node, unlike a browser, then waits for the end of the connection itself: being told is what counts.
  check('the host closes a player', await until(() => cleo.socket.readyState >= 2));
  check('and hears that they are gone', await until(() => ana.heard.at(-1) === `-${other}`));

  const again = host('ABC234');
  check(
    'the host takes the room over',
    await until(() => again.heard[0] === 'ok' && ana.closed === 4000),
  );
  check('players are sent to connect again', await until(() => ben.closed === 4405));
  const back = connect('join/ABC234');
  check('and can', await until(() => back.heard[0] === 'ok' && again.heard[1]?.[0] === '+'));
  back.send('x'.repeat(17_000));
  check('too long a message ends it', await until(() => back.closed === 4408));
  const loud = connect('join/ABC234');
  await until(() => loud.heard[0] === 'ok');
  for (let i = 0; i < 90; i += 1) loud.send('x');
  check('too many messages end it', await until(() => loud.closed === 4408));
  const many = Array.from({ length: 7 }, () => connect('join/ABC234'));
  check('a room has a limit', await until(() => many.some((g) => g.closed === 4409)));
  again.socket.close();
  check(
    'the host goes, and the players are told',
    await until(() => many.every((g) => g.socket.readyState >= 2)),
  );
  const late = connect('join/ABC234');
  check('the host is away', await until(() => late.closed === 4405));

  const stranger = connect('join/ABC234', [], 'https://example.com');
  check(
    'another website is refused',
    await until(() => stranger.closed === 1006 || stranger.closed === 1002),
  );
  const guesses = Array.from({ length: 45 }, (_, i) =>
    connect(`join/${String((i % 8) + 2).repeat(6)}`),
  );
  check('guessing codes is slowed down', await until(() => guesses.some((g) => g.closed === 4408)));
} catch (error) {
  failed += 1;
  console.error(error, log);
} finally {
  if (failed > 0) console.log(log.slice(-3000));
  // Wrangler has a child of its own.
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(server.pid), '/t', '/f']);
  else server.kill('SIGINT');
  await Promise.race([once(server, 'exit'), wait(5000)]);
}
console.log(failed === 0 ? 'relay check passed' : `relay check failed: ${failed}`);
process.exit(failed === 0 ? 0 : 1);
