// Used once, on 2026-12-11, to choose the product. Takes args.brief and args.digest (the research so far).
// Four gap-research angles with claim checks (Haiku), then four independent designs from different lenses (Opus, medium),
// then four judges with different lenses scoring all designs (Haiku, high).
// Output: docs/research/design-panel.json. The workflow runner provides agent, pipeline, parallel, phase and log.

export const meta = {
  name: 'ex-monster-design-panel',
  description: 'Fill research gaps, then run a four-angle design panel with judges for the ex-monster battle page',
  phases: [
    { title: 'Research', detail: '4 gap angles: Laravel Rust, genre IP boundary, game feel, code-drawn pixel monsters', model: 'haiku' },
    { title: 'Verify', detail: 'check each angle\'s claims against its sources', model: 'haiku' },
    { title: 'Design', detail: '4 independent designs from different angles', model: 'opus' },
    { title: 'Judge', detail: '4 judges with different lenses score all designs', model: 'haiku' },
  ],
}

const BRIEF = args.brief
const DIGEST = args.digest

const RULES = [
  'Today is 2026-12-11. You research one angle for the project below.',
  'Use web search and page fetch tools (WebSearch, or the Parallel Search web_search / web_fetch tools found through ToolSearch; for library documentation also the Context7 tools). Run at least 6 distinct searches and read the strongest sources. Prefer primary sources: official documentation, source repositories, court filings and official statements, creator talks and postmortems.',
  'Never put any personal details about the user or their machine in a search query or request.',
  'Report only what a source supports. Every finding needs a source URL you actually opened. If you could not confirm something, leave it out or mark confidence low.',
  'Keep it tight: at most 14 findings, each under 70 words, and 4 to 7 takeaways the builder can act on.',
  '',
  BRIEF,
].join('\n')

const FINDINGS = {
  type: 'object',
  properties: {
    findings: { type: 'array', items: { type: 'object', properties: {
      claim: { type: 'string' }, evidence: { type: 'string' }, source_url: { type: 'string' },
      confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    }, required: ['claim', 'evidence', 'source_url', 'confidence'] } },
    takeaways: { type: 'array', items: { type: 'string' } },
  },
  required: ['findings', 'takeaways'],
}
const VERDICTS = {
  type: 'object',
  properties: { verdicts: { type: 'array', items: { type: 'object', properties: {
    index: { type: 'number' },
    verdict: { type: 'string', enum: ['confirmed', 'partly', 'unconfirmed', 'refuted'] },
    note: { type: 'string' },
  }, required: ['index', 'verdict', 'note'] } } },
  required: ['verdicts'],
}

const ANGLES = [
  { key: 'laravel-rust', q: 'Laravel Rust, the Rust web framework released in beta on 1 December 2026 (source at github.com/laravel/rust-framework, crate laravel-rust on crates.io). From the official documentation, the official Laravel blog announcement and the repository: how to create a project, the project layout, how the frontend works (Inertia with React, asset build), how real-time works (broadcasting, Reverb, public, private and presence channels, and whether a route can serve a raw WebSocket through the underlying Axum router), database and cache support, queues and scheduled tasks, testing tools, how to deploy it on Laravel Cloud (build and start commands, WebSocket support, scaling), the current version and the known gaps or bugs of the beta. Also say which documentation sources exist (official site, Context7 library ids) so coding agents can look things up.' },
  { key: 'genre-ip-boundary', q: 'Where the legal line sits for an original parody game in the pixel-art monster-battle genre. Cover: what Nintendo and The Pokemon Company have enforced against (fan games using their creatures and names, and the 2024 patent suit against the maker of Palworld, including which game mechanics the patents cover); which original monster-battle games ship without trouble (for example Temtem, Coromon, Cassette Beasts, Nexomon) and which genre conventions they all share freely (turn-based battles, health bars, type charts, four moves, pixel sprites); which specific elements are protected or risky (creature designs, names, the ball item, screen layouts and fonts, sounds and music, slogans, trademarks in a title or domain); and how parody and trade dress have been treated. End with a plain list: safe genre conventions, things to avoid.' },
  { key: 'game-feel', q: 'The craft of game feel and feedback ("juice") for a tap-driven browser game on phones: the classic talks and writeups (Juice it or lose it, The art of screenshake, and similar), the specific techniques (screen shake, hit stop, squash and stretch, particles, number popups, combo counters, sound layering, haptics and their limits on iPhone), how clicker and idle games build feedback loops, how Stimulation Clicker and similar parodies stage deliberate overstimulation without becoming unreadable, accessibility guards (reduced motion, flashing limits for photosensitive users), and performance limits for many animated sprites and particles on mid-range phones in a canvas or WebGL scene.' },
  { key: 'code-drawn-monsters', q: 'Techniques for drawing pixel-art monsters by code in the browser, with no AI model and no artist: classic procedural sprite generators (mirrored random masks, cellular automata, template and part based assembly, palette selection, outline and shading passes), examples and open source generators, how to make results look intentionally designed and varied from a seed (so that three chosen traits always give the same monster), simple sprite animation by code (idle bob, attack lunge, hit flash), crisp pixel rendering on high-density phone screens (integer scaling, image-rendering, canvas versus WebGL), and whether doing the generation in Rust compiled to WebAssembly is practical and what it adds (speed, shared code between server and browser for share images).' },
]

const sweepPrompt = a => RULES + '\n\nYour research angle (' + a.key + '): ' + a.q
const verifyPrompt = (r, a) => [
  'You check research claims. Angle: ' + a.key + '. Today is 2026-12-11.',
  'For each numbered claim below, open its source URL (WebFetch or the Parallel Search web_fetch tool found through ToolSearch) and check whether the source supports the claim. If the URL fails, run one web search to find another source. Try to refute, not to agree. Check the date of each source.',
  'Verdicts: confirmed (source supports it), partly (supports a weaker version, say which), unconfirmed (could not check), refuted (source or other evidence contradicts it).',
  'Never put personal details in a request. Return one verdict per claim, using its index. Keep each note under 40 words.',
  '',
  r.findings.map((f, i) => i + '. ' + f.claim + ' | evidence: ' + f.evidence + ' | source: ' + f.source_url).join('\n'),
].join('\n')

phase('Research')
const research = (await pipeline(
  ANGLES,
  a => agent(sweepPrompt(a), { label: 'research: ' + a.key, phase: 'Research', schema: FINDINGS, agentType: 'general-purpose', model: 'haiku', effort: 'medium' }),
  async (r, a) => {
    if (!r) return null
    if (!r.findings.length) return { angle: a.key, findings: [], takeaways: r.takeaways, verified: false }
    const v = await agent(verifyPrompt(r, a), { label: 'verify: ' + a.key, phase: 'Verify', schema: VERDICTS, agentType: 'general-purpose', model: 'haiku', effort: 'xhigh' })
    const byIndex = {}
    if (v) v.verdicts.forEach(x => { byIndex[x.index] = x })
    return {
      angle: a.key,
      findings: r.findings.map((f, i) => ({ ...f, verdict: byIndex[i] ? byIndex[i].verdict : 'unverified', verdict_note: byIndex[i] ? byIndex[i].note : '' })),
      takeaways: r.takeaways, verified: !!v,
    }
  }
)).filter(Boolean)
const missing = ANGLES.map(a => a.key).filter(k => !research.some(r => r.angle === k))
if (missing.length) log('Research angles that returned nothing: ' + missing.join(', '))

const newDigest = research.map(r => '## ' + r.angle + '\nTakeaways:\n' + r.takeaways.map(t => '- ' + t).join('\n') + '\nChecked claims:\n' + r.findings.filter(f => f.verdict !== 'refuted').map(f => '- [' + f.verdict + '] ' + f.claim + (f.verdict === 'partly' ? ' (checker: ' + f.verdict_note + ')' : '')).join('\n')).join('\n\n')

const DESIGN = {
  type: 'object',
  properties: {
    title_options: { type: 'array', items: { type: 'string' } },
    one_sentence_premise: { type: 'string' },
    philosophical_message: { type: 'string' },
    first_10_seconds: { type: 'string' },
    core_loop: { type: 'string' },
    escalation_timeline: { type: 'array', items: { type: 'object', properties: { at: { type: 'string' }, what_happens: { type: 'string' } }, required: ['at', 'what_happens'] } },
    monsters: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, type: { type: 'string' }, red_flag: { type: 'string' }, signature_move: { type: 'string' }, look: { type: 'string' } }, required: ['name', 'type', 'red_flag', 'signature_move'] } },
    type_chart: { type: 'array', items: { type: 'string' } },
    player_moves: { type: 'array', items: { type: 'string' } },
    cookie_boss: { type: 'string' },
    dopamine_layer: { type: 'string' },
    win_ending: { type: 'string' },
    lose_ending: { type: 'string' },
    share_card: { type: 'string' },
    live_shared_layer: { type: 'string' },
    quiet_hours_plan: { type: 'string' },
    nerd_feats: { type: 'array', items: { type: 'object', properties: { feat: { type: 'string' }, why_developers_care: { type: 'string' }, how: { type: 'string' } }, required: ['feat', 'why_developers_care', 'how'] } },
    best_lines: { type: 'array', items: { type: 'string' } },
    risks: { type: 'array', items: { type: 'string' } },
    cut_list: { type: 'array', items: { type: 'string' } },
  },
  required: ['title_options', 'one_sentence_premise', 'philosophical_message', 'first_10_seconds', 'core_loop', 'escalation_timeline', 'monsters', 'type_chart', 'player_moves', 'cookie_boss', 'dopamine_layer', 'win_ending', 'lose_ending', 'share_card', 'live_shared_layer', 'quiet_hours_plan', 'nerd_feats', 'best_lines', 'risks', 'cut_list'],
}

const LENSES = [
  { key: 'comedy-first', brief: 'You are a comedy writer. Lead with the jokes: the bits, the escalation from normal to unhinged minute by minute, the deadpan voice of the game, and a philosophical message that lands as the last laugh. Every screen needs a line worth screenshotting. Write the actual lines.' },
  { key: 'feel-first', brief: 'You are a game-feel designer. Lead with the core loop and the feedback: what one tap does in the first second, how the dopamine layer stacks (coins, combos, shake, slots) as deliberate overstimulation that stays readable on a phone, and how the mess is staged so it escalates and does not start at maximum.' },
  { key: 'flex-first', brief: 'You are a principal engineer who loves absurd projects. Lead with the technical feats developers will respect: what is hard, visible and explainable in one sentence, what real numbers the build writeup can quote, how Laravel Rust, real-time and Rust compiled to WebAssembly are used for a reason, and how each feat serves the joke.' },
  { key: 'share-first', brief: 'You are a growth designer for viral web toys. Lead with the first five seconds, the screenshot and screen-recording moments, the share card and its exact text, why someone sends this to one specific friend, how it travels on Instagram stories and X despite buried links and restricted in-app browsers, and what happens in quiet hours with few visitors.' },
]

const designPrompt = l => [
  'Design a complete concept for the page described in the brief. ' + l.brief,
  'Respect every decision in the brief. All creatures, names, art directions and interface ideas must be original: use only the shared conventions of the monster-battle genre, and follow the "things to avoid" list from the genre research. Jokes aim at behaviours, at the visitor and at the absurd.',
  'Be specific and concrete: real names, real lines, real numbers. Give 3 to 5 title options, 8 to 12 monsters, an escalation timeline for a session of about 3 minutes, 3 to 6 nerd feats, your 10 best lines, the main risks and a cut list of things to leave out of version one. Keep each text field under 120 words.',
  '',
  BRIEF,
  '',
  'RESEARCH DIGEST, EARLIER ROUNDS (takeaways only):',
  DIGEST,
  '',
  'RESEARCH DIGEST, THIS ROUND (claims carry a checker verdict):',
  newDigest,
].join('\n')

phase('Design')
const designs = (await parallel(LENSES.map(l => () =>
  agent(designPrompt(l), { label: 'design: ' + l.key, phase: 'Design', schema: DESIGN, model: 'opus', effort: 'medium' })
    .then(d => d ? { lens: l.key, design: d } : null)
))).filter(Boolean)
if (designs.length < LENSES.length) log('Only ' + designs.length + ' of ' + LENSES.length + ' designs came back')

const SCORES = {
  type: 'object',
  properties: {
    scores: { type: 'array', items: { type: 'object', properties: { design: { type: 'string' }, score: { type: 'number' }, reason: { type: 'string' } }, required: ['design', 'score', 'reason'] } },
    best_ideas: { type: 'array', items: { type: 'object', properties: { from: { type: 'string' }, idea: { type: 'string' }, why: { type: 'string' } }, required: ['from', 'idea', 'why'] } },
    kill_list: { type: 'array', items: { type: 'object', properties: { from: { type: 'string' }, idea: { type: 'string' }, why: { type: 'string' } }, required: ['from', 'idea', 'why'] } },
  },
  required: ['scores', 'best_ideas', 'kill_list'],
}
const JUDGES = [
  { key: 'average-joe', brief: 'You are a non-technical person scrolling Instagram on a phone. Judge only this: do I get it in 5 seconds, do I laugh out loud, would I send it to a friend or post my result? Penalise anything that needs explaining, any inside joke for programmers, and any joke that is mean to a group of people.' },
  { key: 'developer', brief: 'You are a sceptical senior developer on X and Hacker News. Judge only this: is there one hard, visible technical feat that serves the joke, would the build writeup teach me something, and is anything a thin wrapper, a gimmick or overclaimed? Penalise technology used for no reason.' },
  { key: 'chaos-with-a-spine', brief: 'You are a game director. Judge only this: is the page as messy, loud and feedback-heavy as the owner wants while still having one clear premise, a readable screen on a phone, an escalation that builds, and a philosophical message that lands as a joke and not as a lecture?' },
  { key: 'risk-and-buildability', brief: 'You are a producer and a cautious lawyer in one. Judge only this: can AI coding agents build it unattended from a spec with pass or fail checks, does it stay clear of the "things to avoid" list for the monster-battle genre, does it work inside the Instagram and X in-app browsers, and does it survive both a traffic spike and an empty room?' },
]
const allDesigns = designs.map(d => '=== DESIGN ' + d.lens + ' ===\n' + JSON.stringify(d.design)).join('\n\n')
phase('Judge')
const judgments = (await parallel(JUDGES.map(j => () =>
  agent([
    j.brief,
    'Score each design from 1 to 10 against your lens, with one reason under 50 words. Then list up to 8 best individual ideas across all designs (say which design each came from) and up to 6 ideas to kill. Be harsh and specific. Use the design names exactly as given.',
    '',
    BRIEF,
    '',
    'Genre research for the risk lens:',
    (research.find(r => r.angle === 'genre-ip-boundary') || { takeaways: [] }).takeaways.map(t => '- ' + t).join('\n'),
    '',
    allDesigns,
  ].join('\n'), { label: 'judge: ' + j.key, phase: 'Judge', schema: SCORES, model: 'haiku', effort: 'high' })
    .then(s => s ? { judge: j.key, ...s } : null)
))).filter(Boolean)

return { research, designs, judgments, missing }
