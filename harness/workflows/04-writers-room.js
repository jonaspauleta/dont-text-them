// Used once, on 2026-12-11, to write the joke bank. Takes args.brief.
// Twelve writers, one category each (Sonnet, medium), then two judges per category score every line: one for laughs, one
// for craft and rule breaks (Haiku, high).
// Output: content/jokes.json. The workflow runner provides agent, pipeline, parallel, phase and log.

export const meta = {
  name: 'dont-text-them-writers-room',
  description: 'Twelve joke writers by category, each batch scored by two judges',
  phases: [
    { title: 'Write', detail: '12 writers, about 45 lines each, one category per writer', model: 'sonnet' },
    { title: 'Judge', detail: '2 judges per category: laugh test and rules test', model: 'haiku' },
  ],
}
const BRIEF = args.brief
const CATS = [
  { key: 'red-flag-chips', n: 60, what: 'Red flags the player can tap to build their ex. Each is a chip label under 40 characters, a behaviour anyone recognises from dating (for example: Says "u up" at 2am). Also give each one a one-line battle effect in the note field.' },
  { key: 'monster-roster', n: 30, what: 'Monster archetypes. For each: text = the NAME in capitals plus a type (for example THE BREADCRUMBER, Crumb type); note = its signature move and one line the game says when it appears. Types are red-flag themed and original.' },
  { key: 'enemy-battle-lines', n: 50, what: 'Battle log lines for when the ex monster acts: attacks, heals, status effects, taunts. Use the form "THE X used MOVE. Result." with archetype names you invent.' },
  { key: 'player-moves', n: 45, what: 'The player\'s moves and their results. text = the battle log line when the player uses the move (for example: You used PARAGRAPH...). note = the move name in capitals. Include strong moves, useless moves and moves that backfire.' },
  { key: 'type-chart', n: 40, what: 'Type matchup lines for a type chart that is itself a roast. Form: "X beats Y" or "X is not very effective against Y", plus an optional short reason in the note field. The chart must be funny as one screenshot.' },
  { key: 'cookie-boss', n: 40, what: 'Lines for the cookie-consent banner boss: its entrance, its attacks, its absurd toggles and vendor counts, its button labels, and its defeat. The site really sets zero cookies, and the boss knows it.' },
  { key: 'dopamine-layer', n: 50, what: 'The useless reward layer: names for worthless currencies, combo callouts, fake achievements, level-up messages, slot results, daily-streak guilt, ticker headlines. All of it worth nothing, and the game says so.' },
  { key: 'final-boss-is-you', n: 45, what: 'The twist and the loop: lines for the reveal that the final boss is the player, names for each improved version of the player (for example: YOU, BUT HYDRATED), lines for shedding a red flag, and lines as the noise fades each round.' },
  { key: 'endings', n: 45, what: 'Endings: the PUT THE PHONE DOWN countdown, the silence, fake stoic quotes signed with funny doubtful attributions (for example: Marcus Aurelius, probably), the deadpan undercut after a sincere line, the lose ending around the faked "hey stranger" text, and replay prompts.' },
  { key: 'ai-slop-receipts', n: 50, what: 'FOR DEVELOPERS. The page admits it is AI slop, with pride and receipts. Write footer lines, credits, a "how this was made" section, loading messages, README lines and commit-message-style jokes. Use placeholders in curly braces for real numbers: {agents}, {tokens}, {human_messages}, {commits}, {tests}. The human owner mostly typed "yes". The code quality is very high, and that is part of the joke.' },
  { key: 'share-and-live', n: 45, what: 'Share-card captions and headline stats a player would post about themselves, link-preview titles, lines for the live counter of people awake and not texting, quiet-hours lines when almost nobody is online, and lines for the 2am world boss "U UP?".' },
  { key: 'system-messages', n: 40, what: 'System and edge-state copy in the same deadpan voice: loading states, the 404 page, the rate-limit message, offline and reconnecting notices, the mute button, the calm-mode toggle, the privacy note (nothing is stored, the name never leaves the phone), and the tiny legal footer.' },
]
const LINES = { type: 'object', properties: { lines: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, note: { type: 'string' } }, required: ['text'] } } }, required: ['lines'] }
const SCORES = { type: 'object', properties: { scores: { type: 'array', items: { type: 'object', properties: { index: { type: 'number' }, score: { type: 'number' }, flag: { type: 'string' } }, required: ['index', 'score'] } } }, required: ['scores'] }
const JUDGES = [
  { key: 'laugh', brief: 'You are a non-technical person scrolling on a phone at night. Score each line from 1 to 5 for how hard it makes you laugh on first read: 5 = I would screenshot it, 3 = a smile, 1 = nothing or I do not get it. Be stingy: at most one line in five deserves a 5. If the category is marked FOR DEVELOPERS, judge it as a developer would.' },
  { key: 'rules', brief: 'You are a strict editor. Score each line from 1 to 5 for craft: short, clear, deadpan, original, fits its slot in the game. Set flag to a few words whenever a line breaks a rule in the brief (aims at a group or at bodies, assumes a gender, uses a real brand or person, borrows from an existing game or show, needs coding knowledge outside a developer category, or is too long). A flagged line scores 1.' },
]
const writePrompt = c => [
  'You are a comedy writer in a writers\' room for the game below. Write ' + c.n + ' lines for one category. Write far more than you keep: draft, cut the weak half, and return only lines you would fight for. Every line must be different in shape, not the same joke reworded.',
  '',
  'CATEGORY (' + c.key + '): ' + c.what,
  '',
  BRIEF,
].join('\n')
const judgePrompt = (j, c, lines) => [
  j.brief,
  'Return one score per line, using its index. Category: ' + c.key + '. ' + c.what,
  '',
  BRIEF,
  '',
  'LINES:',
  lines.map((l, i) => i + '. ' + l.text + (l.note ? '  [note: ' + l.note + ']' : '')).join('\n'),
].join('\n')
const out = await pipeline(
  CATS,
  c => agent(writePrompt(c), { label: 'write: ' + c.key, phase: 'Write', schema: LINES, model: 'sonnet', effort: 'medium' }),
  async (w, c) => {
    if (!w || !w.lines.length) return null
    const votes = await parallel(JUDGES.map(j => () => agent(judgePrompt(j, c, w.lines), { label: 'judge ' + j.key + ': ' + c.key, phase: 'Judge', schema: SCORES, model: 'haiku', effort: 'high' })))
    const pick = (v, i) => v ? v.scores.find(s => s.index === i) : null
    return {
      category: c.key,
      judged: votes.filter(Boolean).length,
      lines: w.lines.map((l, i) => {
        const a = pick(votes[0], i), b = pick(votes[1], i)
        return { text: l.text, note: l.note || '', laugh: a ? a.score : null, craft: b ? b.score : null, flag: (b && b.flag) || '' }
      }),
    }
  }
)
const done = out.filter(Boolean)
const missing = CATS.map(c => c.key).filter(k => !done.some(d => d.category === k))
if (missing.length) log('Categories that returned nothing: ' + missing.join(', '))
return { categories: done, missing }
