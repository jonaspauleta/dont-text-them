// Used once, on 2026-12-11, to research what makes a single web page funny and shareable.
// Ten research angles run in parallel (Haiku, medium). A second Haiku (extra high) then tries to refute each angle's claims
// against their sources, a completeness critic names what is missing, and the gaps are researched.
// Output: docs/research/sweep-general.json. The workflow runner provides agent, pipeline, parallel, phase and log.

export const meta = {
  name: 'funny-page-research',
  description: 'Research what makes a single web page funny and shareable for a general audience',
  phases: [
    { title: 'Sweep', detail: '10 web research angles in parallel', model: 'haiku' },
    { title: 'Verify', detail: 'check each angle\'s claims against its sources', model: 'haiku' },
    { title: 'Critic', detail: 'find what the sweep missed', model: 'haiku' },
    { title: 'Gap fill', detail: 'research the missing angles', model: 'haiku' },
  ],
}

const RULES = [
  'Context: a solo web developer wants to build one funny web page to post on their personal social media. The goal is that ordinary, non-technical people laugh out loud and share it. Today is 2026-12-11.',
  'Use web search and page fetch tools (WebSearch, or the Parallel Search web_search / web_fetch tools found through ToolSearch). Run at least 6 distinct searches and read the strongest sources. Prefer primary sources: the page itself, creator interviews and postmortems, published studies, platform documentation.',
  'Never put any personal details about the user or their machine in a search query or request.',
  'Report only what a source supports. Every finding needs a source URL you actually opened. If you could not confirm something, leave it out or mark confidence low. Do not invent traffic numbers.',
  'Keep it tight: at most 12 findings and at most 12 examples, each under 60 words.',
].join('\n')

const FINDINGS = {
  type: 'object',
  properties: {
    findings: { type: 'array', items: { type: 'object', properties: {
      claim: { type: 'string' },
      evidence: { type: 'string' },
      source_url: { type: 'string' },
      confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    }, required: ['claim', 'evidence', 'source_url', 'confidence'] } },
    examples: { type: 'array', items: { type: 'object', properties: {
      name: { type: 'string' },
      url: { type: 'string' },
      year: { type: 'string' },
      mechanic: { type: 'string' },
      why_it_spread: { type: 'string' },
      reach: { type: 'string' },
    }, required: ['name', 'mechanic', 'why_it_spread'] } },
    takeaways: { type: 'array', items: { type: 'string' } },
  },
  required: ['findings', 'examples', 'takeaways'],
}

const VERDICTS = {
  type: 'object',
  properties: {
    verdicts: { type: 'array', items: { type: 'object', properties: {
      index: { type: 'number' },
      verdict: { type: 'string', enum: ['confirmed', 'partly', 'unconfirmed', 'refuted'] },
      note: { type: 'string' },
    }, required: ['index', 'verdict', 'note'] } },
  },
  required: ['verdicts'],
}

const ANGLES = [
  { key: 'classics', q: 'The canon of single-serving and joke websites from 2000 to 2020 that ordinary people shared (for example Zombo.com, Pointer Pointer, The Useless Web, Hacker Typer, Is It Christmas, Cat Bounce, Staggering Beauty, and others you find). For each: the mechanic, how long until the laugh, and why people passed it on. Extract the patterns that repeat.' },
  { key: 'recent', q: 'Funny or playful web pages and web toys that went viral from 2023 to 2026 with general audiences (for example neal.fun projects such as The Password Game, Infinite Craft, Stimulation Clicker, Internet Roadtrip, and any others you find, including ones from late 2025 and 2026). For each: the mechanic, reported reach, and why it spread. What changed compared with older joke sites?' },
  { key: 'personalised', q: 'Personalised roast and result-card pages: sites where a person enters something about themselves and gets a funny, shareable verdict (for example How Bad Is Your Streaming Music, Receiptify, Spotify Wrapped clones, GitHub or X profile roasts, AI roast generators, wrapped-style year summaries, and newer ones). How does the share loop work, what input do they ask for, what makes the result card get posted, and what made some fail?' },
  { key: 'humor-science', q: 'The research on why things are funny, applied to interactive pages: benign violation theory, incongruity resolution, superiority, relief; what is funny to a broad general audience versus a niche; visual and physical humour versus wordplay; how humour crosses language and culture; and what research says about timing and surprise. Give practical rules a page designer can use.' },
  { key: 'sharing-psychology', q: 'Why people share funny content on their own social accounts: Jonah Berger\'s STEPPS and the high-arousal emotion studies, social currency and identity signalling, tagging friends, in-group references, and any data on what kind of humour gets shared versus only liked. What makes someone share a link or a screenshot of a web page specifically?' },
  { key: 'platforms', q: 'How links and web pages actually travel on social platforms in 2025 and 2026: Instagram stories and link stickers, TikTok, X link reach, Threads, Bluesky, LinkedIn, Facebook, WhatsApp groups. Cover link reach penalties, link preview cards (Open Graph images), in-app browser limits, and whether screenshots, screen recordings or generated images spread better than the link itself. What should a page provide so it is easy to share on each?' },
  { key: 'portugal', q: 'Portuguese and wider Lusophone internet humour: joke websites, generators, meme pages and web toys that went viral in Portugal (and Brazil where relevant), the themes ordinary Portuguese people laugh at and share in WhatsApp groups and on Instagram (bureaucracy, football, public transport, regional rivalries, daily life and others you find), and which universal no-language formats also work there. Search in Portuguese as well as English.' },
  { key: 'risks', q: 'How funny viral pages go wrong: jokes that flopped or drew backlash, legal trouble (trademark and brand parody, using real people\'s names or photos, GDPR when a page collects user data in the EU, scraping social profiles), runaway costs when a page with an AI or paid API endpoint goes viral, abuse and prompt injection of AI joke generators, and moderation of user-generated output. Give concrete cases and the guardrails that work.' },
  { key: 'craft', q: 'The craft of building a funny interactive page, from creators themselves: interviews, talks and postmortems by people such as Neal Agarwal and other makers of viral web toys. Cover interaction patterns that cause laughs (escalation, fake loading and fake bureaucracy, absurd physics, deadpan official tone, sound, unexpected consequences), the first five seconds, mobile-first design, how long a session should be, and how they launched and seeded the page.' },
  { key: 'formats', q: 'A taxonomy of comedic web page formats with evidence of which ones spread: parody product or startup landing pages, absurd calculators and pointless tools, excuse or name generators, fake official certificates and awards, personality quizzes with shareable results, fake operating systems or fake apps, escalating clicker games, prank pages to send to a friend, and single-purpose yes/no pages. For each format: one or two strong examples, how hard it is for one developer to build, and how it gets shared.' },
]

const sweepPrompt = a => RULES + '\n\nYour research angle (' + a.key + '): ' + a.q + '\n\nReturn findings, examples and 3 to 6 takeaways that a page builder can act on.'

const verifyPrompt = (r, a) => [
  'You check research claims. Angle: ' + a.key + '.',
  'For each numbered claim below, open its source URL (WebFetch or the Parallel Search web_fetch tool found through ToolSearch) and check whether the source supports the claim. If the URL fails, run one web search to find another source. Try to refute, not to agree.',
  'Verdicts: confirmed (source supports it), partly (supports a weaker version, say which), unconfirmed (could not check), refuted (source or other evidence contradicts it).',
  'Never put personal details in a request. Return one verdict per claim, using its index. Keep each note under 40 words.',
  '',
  r.findings.map((f, i) => i + '. ' + f.claim + ' | evidence: ' + f.evidence + ' | source: ' + f.source_url).join('\n'),
].join('\n')

phase('Sweep')
const results = await pipeline(
  ANGLES,
  a => agent(sweepPrompt(a), { label: 'sweep: ' + a.key, phase: 'Sweep', schema: FINDINGS, agentType: 'general-purpose', model: 'haiku', effort: 'medium' }),
  async (r, a) => {
    if (!r) return null
    if (!r.findings.length) return { angle: a.key, ...r, verified: false }
    const v = await agent(verifyPrompt(r, a), { label: 'verify: ' + a.key, phase: 'Verify', schema: VERDICTS, agentType: 'general-purpose', model: 'haiku', effort: 'xhigh' })
    const byIndex = {}
    if (v) v.verdicts.forEach(x => { byIndex[x.index] = x })
    return {
      angle: a.key,
      findings: r.findings.map((f, i) => ({ ...f, verdict: byIndex[i] ? byIndex[i].verdict : 'unverified', verdict_note: byIndex[i] ? byIndex[i].note : '' })),
      examples: r.examples,
      takeaways: r.takeaways,
      verified: !!v,
    }
  }
)

const done = results.filter(Boolean)
const failed = ANGLES.filter((a, i) => !results[i]).map(a => a.key)
if (failed.length) log('Angles that returned nothing: ' + failed.join(', '))

phase('Critic')
const GAPS = {
  type: 'object',
  properties: { gaps: { type: 'array', items: { type: 'object', properties: {
    key: { type: 'string' }, question: { type: 'string' }, why_it_matters: { type: 'string' },
  }, required: ['key', 'question', 'why_it_matters'] } } },
  required: ['gaps'],
}
const digest = done.map(r => '## ' + r.angle + '\nTakeaways: ' + r.takeaways.join(' | ') + '\nExamples: ' + r.examples.map(e => e.name).join(', ') + '\nClaims: ' + r.findings.map(f => f.claim + ' [' + f.verdict + ']').join(' | ')).join('\n\n')
const critic = await agent([
  'A solo web developer wants to build one funny web page that ordinary people share on social media. Below is a digest of research gathered so far, by angle.',
  'Your job: name what is missing. Which angle was not researched, which important claim is unverified or refuted and needs a second look, which kind of example is absent (for instance pages that work with no text, pages aimed at people over 40, pages that spread through messaging apps)?',
  'Return at most 4 gaps, the ones that would most change which page to build. Each gap needs a short key and a research question a web researcher can answer. If nothing important is missing, return an empty list.',
  failed.length ? 'These angles failed and returned nothing, so treat them as gaps if they matter: ' + failed.join(', ') : '',
  '',
  digest,
].join('\n'), { label: 'completeness critic', phase: 'Critic', schema: GAPS, model: 'haiku', effort: 'high' })

const gaps = critic ? critic.gaps.slice(0, 4) : []
if (critic && critic.gaps.length > 4) log('Critic named ' + critic.gaps.length + ' gaps; researching the first 4 only')

phase('Gap fill')
const gapResults = (await parallel(gaps.map(g => () =>
  agent(sweepPrompt({ key: g.key, q: g.question + ' (Why it matters: ' + g.why_it_matters + ')' }), { label: 'gap: ' + g.key, phase: 'Gap fill', schema: FINDINGS, agentType: 'general-purpose', model: 'haiku', effort: 'medium' })
    .then(r => r ? { angle: 'gap:' + g.key, question: g.question, ...r, verified: false } : null)
))).filter(Boolean)
if (gapResults.length) log('Gap-fill findings are not independently verified')

return { angles: done, gaps: gapResults, failed }
