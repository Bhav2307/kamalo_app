/* eslint-env node */
/**
 * FOR LOCAL TESTING ONLY. Never deploy this: it says "approved" without checking anybody.
 *
 * It stands between the app and the real backend. The two HyperVerge calls are answered here, and after an approval the
 * profile sent to the phone says that KYC is full. Everything else goes to the backend, where nothing about KYC changes.
 *
 *   node tools/kyc-test-server.js [backend URL] [--lan]
 *
 * The backend URL comes from .env when it is left out. --lan lets phones on the same Wi-Fi connect.
 */
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const PORT = Number(process.env.PORT ?? 3001);
const HELP = {
  approved: 'KYC becomes full on the phone', pending: 'the user has not finished', review: 'a person has to check it', rejected: 'the check failed',
  error: 'verify answers 503', off: 'both calls go to the backend (404 there opens the older steps)',
};

const args = process.argv.slice(2);
const lan = args.includes('--lan');
const fromEnv = () => {
  try {return /^API_BASE_URL=(.+)$/m.exec(fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8'))?.[1].trim();} catch {return undefined;}
};
const backend = new URL(args.find(a => !a.startsWith('--')) ?? fromEnv() ?? 'http://localhost:3000');
// 10.0.2.2 is how the Android emulator names this computer.
if (backend.hostname === '10.0.2.2') {backend.hostname = 'localhost';}

let result = 'pending';
let full = false;
let count = 0;

const answer = (res, code, data, message = 'OK') => {
  res.writeHead(code, {'Content-Type': 'application/json'});
  res.end(JSON.stringify({code, status: code < 300 ? 'T' : 'F', message, data}));
};

/** Passes the call on. With `change`, the JSON answer is edited on its way back. */
const forward = (req, res, change) => {
  const headers = {...req.headers, host: backend.host};
  if (change) {delete headers['accept-encoding']; delete headers['if-none-match'];}
  const out = (backend.protocol === 'https:' ? https : http).request(
    {protocol: backend.protocol, hostname: backend.hostname, port: backend.port, path: req.url, method: req.method, headers},
    back => {
      if (!change) {res.writeHead(back.statusCode, back.headers); back.pipe(res); return;}
      const parts = [];
      back.on('data', p => parts.push(p));
      back.on('end', () => {
        let body = Buffer.concat(parts);
        try {body = Buffer.from(JSON.stringify(change(JSON.parse(body.toString()))));} catch {/* not JSON: sent as it is */}
        const kept = {...back.headers, 'content-length': body.length};
        delete kept['transfer-encoding'];
        res.writeHead(back.statusCode, kept);
        res.end(body);
      });
    });
  out.on('error', e => {
    console.log(`  backend not reachable: ${e.code ?? e.message}`);
    if (res.headersSent) {res.destroy();} else {answer(res, 502, null, 'Test server: the backend is not reachable');}
  });
  req.pipe(out);
};

const withFullKyc = json => {
  const user = json?.data?.user ?? json?.user;
  if (user) {user.kyc = 'full';}
  return json;
};

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const step = req.method === 'POST' && result !== 'off' ? /\/kyc\/hyperverge\/(start|verify)$/.exec(url)?.[1] : undefined;
  if (step === 'start') {
    req.resume();
    const id = `TEST-${Date.now()}-${++count}`;
    console.log(`start   -> ${id}`);
    answer(res, 200, {access_token: 'test-token', workflow_id: 'test-workflow', transaction_id: id});
  } else if (step === 'verify') {
    req.resume();
    console.log(`verify  -> ${result}`);
    if (result === 'error') {answer(res, 503, null, 'Test server: try again later'); return;}
    if (result === 'approved') {full = true;}
    answer(res, 200, {status: result});
  } else {
    forward(req, res, full && req.method === 'GET' && /\/profile$/.test(url) ? withFullKyc : undefined);
  }
});

server.on('error', e => {console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Set another with PORT=3002.` : e.message); process.exit(1);});
server.listen(PORT, lan ? '0.0.0.0' : '127.0.0.1', () => {
  if (Number(backend.port) === PORT && ['localhost', '127.0.0.1'].includes(backend.hostname)) {
    console.error('The backend URL is this server itself. Give the real one.'); process.exit(1);
  }
  console.log(`KYC test server on http://localhost:${PORT}${lan ? ' (open to your network)' : ''}, backend ${backend.origin}`);
  console.log('Type a result and press Enter. A new result also undoes an earlier approval.');
  for (const [name, text] of Object.entries(HELP)) {console.log(`  ${name.padEnd(9)} ${text}`);}
  console.log(`now: ${result}`);
});

readline.createInterface({input: process.stdin}).on('line', line => {
  const word = line.trim().toLowerCase();
  if (!word) {return;}
  if (!(word in HELP)) {console.log(`Use one of: ${Object.keys(HELP).join(', ')}`); return;}
  result = word; full = false;
  console.log(`now: ${result}`);
});
