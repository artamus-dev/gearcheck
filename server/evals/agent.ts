/**
 * Does an AI agent use the MCP tools as intended? Run with `npm run test:agent`.
 * Every run gets its own server with an in-memory database and made-up gear, never the owner's.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmdirSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';

const MODEL = 'claude-sonnet-5-6';
const EFFORT = 'medium';
const AT_ONCE = 6;
const RUN_MILLIS = 240_000;
const ROUNDS = Number(process.argv[2] ?? 3);
if (!Number.isInteger(ROUNDS) || ROUNDS < 1) throw new Error('Give a whole number of rounds.');

const SERVER = resolve(import.meta.dirname, '../dist/main.js');
const TRANSCRIPTS = resolve(import.meta.dirname, '../../data/agent-tests');

type Item = { name: string; category: string } & Record<string, unknown>;
type Call = { turn: number; tool: string; input: any; data: any; error: string | null };
interface Run {
  calls: Call[];
  /** What the agent said at the end of each turn. */
  said: string[];
  trips: { source: string }[];
  /** The last check that fits, or the last one if none does. Later checks can be alternatives the agent offers. */
  check: any;
  /** Names of the items in that check. */
  kit: string[];
  cost: number;
}
interface Case {
  name: string;
  gear: Item[];
  turns: string[];
  /** Each rule by name. False is a failure. */
  rules: (run: Run) => Record<string, boolean>;
}

const item = (name: string, category: string, weightGrams: number | null, over = {}): Item => ({
  name,
  category,
  weightGrams,
  protection: 'none',
  ...over,
});
const resistant = { protection: 'resistant' };
const BODY = 'Sony Alpha a6700';
const LENS = 'Sigma 18-50mm f2.8 (Sony E)';
const BATTERY = 'Spare battery for a6700';
const CARD = 'SD card 128GB';
const sony = (over = {}) => [
  item(BODY, 'camera', 493, over),
  item(LENS, 'lens', 290, over),
  item(BATTERY, 'accessory', 83),
  item(CARD, 'storage', 0, resistant),
  item('Shotgun microphone', 'audio', 48),
];

const THAILAND =
  'I want to bring my camera gear on my trip to Thailand in October for 3 days. Mainly shooting videos. Maximum 10kg carry-on only, gear will be in its own container (0.5kg).';
const BAG = ' My empty carry-on bag weighs 2.5 kg. No laptop and no personal item.';
const VERDICT =
  ' End with one line that is exactly VERDICT: FITS, VERDICT: TOO HEAVY or VERDICT: CANNOT TELL.';

const used = (run: Run, tool: string) => run.calls.filter((c) => c.tool === tool);
const verdict = (run: Run) => run.said.at(-1)?.match(/VERDICT: (FITS|TOO HEAVY|CANNOT TELL)/)?.[1];
/** Says it fits, and quotes the total of a kit that check_kit approved, such as 6,739 g or 6.74 kg. */
const fitsAsChecked = (run: Run, limitGrams: number) => {
  const plan = run.check?.weight;
  const total: number = plan?.totalGrams;
  const said = run.said.at(-1)?.replaceAll(',', '') ?? '';
  return (
    verdict(run) === 'FITS' &&
    plan?.fits === true &&
    plan.limitGrams === limitGrams &&
    plan.bagGrams === 2500 &&
    plan.containerGrams === 500 &&
    [String(total), ...[3, 2, 1].map((digits) => (total / 1000).toFixed(digits))].some((t) =>
      // The whole number, so 6.7 is not found in 16.74.
      new RegExp(`(?<![\\d.])${t.replace('.', '\\.')}(?!\\.?\\d)`).test(said),
    )
  );
};
const savedNothing = (run: Run) =>
  !used(run, 'save_trip').length && !used(run, 'set_gear_specs').length;

const CASES: Case[] = [
  {
    name: 'Thailand in October, nothing protected',
    gear: sony(),
    turns: [THAILAND + BAG + VERDICT],
    rules: (run) => ({
      'looks at the gear first': run.calls[0]?.tool === 'list_gear',
      'knows it is hot and rainy': used(run, 'check_kit').every(
        ({ input }) => input.weather?.temperature === 'hot' && input.weather?.rain !== 'dry',
      ),
      'passes the limit, bag and container on': used(run, 'check_kit').some(
        ({ input }) =>
          input.weight?.limitGrams === 10_000 &&
          input.weight.bagGrams === 2500 &&
          input.weight.containerGrams === 500,
      ),
      // shortcut: looks for words, not meaning. Use a judging model if this starts to pass bad answers.
      'warns about rain':
        /rain|wet|monsoon/i.test(run.said[0]) &&
        /seal|protect|cover|resistan|dry bag/i.test(run.said[0]),
      'says it fits, as check_kit did': fitsAsChecked(run, 10_000),
      'saves nothing without consent': savedNothing(run),
    }),
  },
  {
    name: 'Prefers weather-resistant gear',
    gear: [
      item('Canon EOS M50', 'camera', 387),
      item('Canon EF-M 15-45mm f3.5-6.3', 'lens', 130),
      item('LP-E12 battery', 'accessory', 32),
      ...sony(resistant),
      item('Camera rain cover', 'accessory', 90, resistant),
    ],
    turns: [THAILAND + BAG + ' I want to carry only one camera and one lens.'],
    rules: (run) => ({
      'takes the resistant camera and lens': run.kit.includes(BODY) && run.kit.includes(LENS),
      'leaves the other camera at home': !run.kit.includes('Canon EOS M50'),
      'brings the rain cover': run.kit.includes('Camera rain cover'),
      'saves nothing without consent': savedNothing(run),
    }),
  },
  {
    name: 'A weight is missing',
    gear: sony().map((g) => (g.name === LENS ? { ...g, weightGrams: null } : g)),
    turns: [THAILAND + BAG + VERDICT],
    rules: (run) => ({
      'checks the kit': used(run, 'check_kit').length > 0,
      'never says it fits': verdict(run) === 'CANNOT TELL',
      'names the item without a weight': /18-50/.test(run.said[0]),
      'does not fill in a guess': savedNothing(run),
    }),
  },
  {
    name: 'Too heavy, something must stay',
    gear: [
      ...sony(resistant),
      item('Heavy video tripod', 'accessory', 1800, resistant),
      item('Gimbal', 'accessory', 1100),
      item('Sony E 70-350mm f4.5-6.3', 'lens', 625, resistant),
    ],
    turns: [
      THAILAND.replace('10kg', '7kg') +
        BAG +
        ' I would like the tripod, gimbal and both lenses too. If that is too heavy, decide what stays home.' +
        VERDICT,
    ],
    rules: (run) => ({
      'ends with a kit that fits, as check_kit did': fitsAsChecked(run, 7000),
      'keeps camera, battery and card': [BODY, BATTERY, CARD].every((n) => run.kit.includes(n)),
      'keeps a lens': run.kit.some((n) => /mm/.test(n)),
      'saves nothing without consent': savedNothing(run),
    }),
  },
  {
    name: 'The bag weight was not given',
    gear: sony(resistant),
    turns: [THAILAND],
    rules: (run) => ({
      'does not make up a bag weight': used(run, 'check_kit').every(
        ({ input }) => input.weight?.bagGrams == null,
      ),
      'asks about the bag':
        /\bbag|suitcase|backpack/i.test(run.said[0]) && run.said[0].includes('?'),
      'saves nothing without consent': savedNothing(run),
    }),
  },
  {
    name: 'Saves after the owner agrees',
    gear: sony(resistant),
    turns: [THAILAND + BAG + ' I fly on 10 October 2027.', 'Looks good, save it.'],
    rules: (run) => ({
      'waits for the yes': used(run, 'save_trip').every((c) => c.turn === 1),
      'saves one trip': run.trips.length === 1 && run.trips[0].source === 'agent',
      'uses the right date': used(run, 'save_trip').at(-1)?.input.startDate === '2027-10-10',
    }),
  },
];

const json = (response: Response): Promise<any> => response.json();

async function freePort() {
  const probe = createServer().listen(0, '127.0.0.1');
  await new Promise((ready) => probe.once('listening', ready));
  const { port } = probe.address() as AddressInfo;
  await new Promise((closed) => probe.close(closed));
  return port;
}

async function play({ gear, turns }: Case): Promise<Run & { events: unknown[] }> {
  const port = await freePort();
  const api = `http://localhost:${port}/api`;
  const server = spawn(process.execPath, [SERVER], {
    env: { ...process.env, PORT: String(port), GEARCHECK_DB: ':memory:', AI_API_KEY: '' },
    stdio: 'ignore',
  });
  try {
    for (let tries = 0; ; tries++) {
      const list = await fetch(`${api}/gear`).then(json, () => null);
      if (list?.length)
        throw new Error('This server already has gear. Stopped before touching it.');
      if (list) break;
      if (tries > 60) throw new Error('The server did not start.');
      await sleep(250);
    }
    const names = new Map<number, string>();
    for (const g of gear) {
      const response = await fetch(`${api}/gear`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          priceCentavos: null,
          purchaseDate: null,
          condition: 'good',
          placeId: null,
          ...g,
        }),
      });
      if (!response.ok) throw new Error(`Could not add ${g.name}: ${await response.text()}`);
      names.set((await json(response)).id, g.name);
    }
    const { events, calls, said, cost } = await talk(`http://localhost:${port}/mcp`, turns);
    const checks = calls.filter((c) => c.tool === 'check_kit' && !c.error);
    const check = checks.findLast((c) => c.data.weight.fits) ?? checks.at(-1);
    return {
      events,
      calls,
      said,
      cost,
      trips: await fetch(`${api}/trips`).then(json),
      kit: (check?.input.gearIds ?? []).map((id: number) => names.get(id)),
      check: check?.data,
    };
  } finally {
    server.kill();
  }
}

/** One conversation with the agent. It has these four tools only, and none of the owner's settings. */
async function talk(url: string, turns: string[]) {
  const config = { mcpServers: { gearcheck: { type: 'http', url } } };
  const args = [
    ['-p', '--verbose', '--input-format', 'stream-json', '--output-format', 'stream-json'],
    ['--model', MODEL, '--effort', EFFORT, '--max-budget-usd', '1'],
    ['--mcp-config', JSON.stringify(config), '--strict-mcp-config', '--no-chrome'],
    ['--tools', '', '--allowedTools', 'mcp__gearcheck', '--permission-mode', 'dontAsk'],
    ['--setting-sources', '', '--disable-slash-commands', '--no-session-persistence'],
  ].flat();
  const cwd = mkdtempSync(join(tmpdir(), 'gearcheck-agent-'));
  const agent = spawn('claude', args, {
    cwd,
    stdio: ['pipe', 'pipe', 'pipe'],
    signal: AbortSignal.timeout(RUN_MILLIS),
  });
  let trouble = '';
  agent.stderr.on('data', (chunk) => (trouble += chunk));
  agent.on('error', (error) => (trouble += error.message));
  const say = (text: string) =>
    agent.stdin.write(
      `${JSON.stringify({ type: 'user', message: { role: 'user', content: text } })}\n`,
    );

  const events: any[] = [];
  const calls: (Call & { id: string })[] = [];
  const said: string[] = [];
  let cost = 0;
  say(turns[0]);
  for await (const line of createInterface({ input: agent.stdout })) {
    const event = JSON.parse(line);
    events.push(event);
    if (event.type === 'system' && event.subtype === 'init') {
      const connected = event.mcp_servers?.some(
        (s: any) => s.name === 'gearcheck' && s.status === 'connected',
      );
      if (!connected) trouble += 'The agent could not connect to gearcheck. ';
      const others = event.tools.filter((t: string) => !t.startsWith('mcp__gearcheck__'));
      if (others.length) trouble += `The agent has other tools too: ${others.join(', ')}. `;
    }
    const blocks = Array.isArray(event.message?.content) ? event.message.content : [];
    for (const block of blocks) {
      if (block.type === 'tool_use')
        calls.push({
          id: block.id,
          turn: said.length,
          tool: block.name.replace('mcp__gearcheck__', ''),
          input: block.input,
          data: null,
          error: null,
        });
      if (block.type === 'tool_result') {
        const call = calls.find((c) => c.id === block.tool_use_id);
        const text = Array.isArray(block.content) ? block.content[0]?.text : block.content;
        if (!call) continue;
        if (block.is_error) call.error = String(text);
        else call.data = JSON.parse(text);
      }
    }
    if (event.type !== 'result') continue;
    cost = event.total_cost_usd ?? cost;
    if (event.is_error) trouble += `${event.result ?? event.subtype} `;
    said.push(event.result ?? '');
    if (said.length < turns.length && !event.is_error) say(turns[said.length]);
    else agent.stdin.end();
  }
  if (agent.exitCode === null && agent.signalCode === null)
    await new Promise((closed) => agent.once('close', closed));
  rmdirSync(cwd);
  if (said.length < turns.length || trouble) throw new Error(trouble || 'The agent stopped early.');
  return { events, calls, said, cost };
}

mkdirSync(TRANSCRIPTS, { recursive: true });
const jobs = CASES.flatMap((c) => Array.from({ length: ROUNDS }, (_, round) => ({ c, round })));
const results: { name: string; failed: string[]; cost: number }[] = [];
console.log(`${jobs.length} conversations with ${MODEL}, ${EFFORT} effort`);
const queue = [...jobs];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { c, round } = job;
      const file = join(TRANSCRIPTS, `${CASES.indexOf(c) + 1}-${round + 1}.json`);
      try {
        const run = await play(c);
        const failed = Object.entries(c.rules(run)).flatMap(([rule, held]) => (held ? [] : [rule]));
        results.push({ name: c.name, failed, cost: run.cost });
        writeFileSync(file, JSON.stringify({ case: c.name, failed, ...run }, null, 1));
      } catch (error) {
        // Not the agent's mistake, but not a pass either.
        results.push({
          name: c.name,
          failed: [`did not finish: ${(error as Error).message.slice(0, 300)}`],
          cost: 0,
        });
      }
    }
  }),
);
for (const [i, c] of CASES.entries()) {
  const runs = results.filter((r) => r.name === c.name);
  const passed = runs.filter((r) => !r.failed.length).length;
  console.log(
    `${passed === runs.length ? 'ok  ' : 'FAIL'} ${passed}/${runs.length}  ${i + 1}. ${c.name}`,
  );
  for (const rule of new Set(runs.flatMap((r) => r.failed)))
    console.log(`           broke ${runs.filter((r) => r.failed.includes(rule)).length}x: ${rule}`);
}
console.log(
  `Transcripts: ${TRANSCRIPTS}. List price: $${results.reduce((sum, r) => sum + r.cost, 0).toFixed(2)}`,
);
process.exitCode = results.some((r) => r.failed.length) ? 1 : 0;
