// Used once, on 2026-12-11, to research pages that are funny to everyone and technically impressive to developers.
// Four research angles (Haiku, medium), each with the same claim check as 01-research-sweep.js (Haiku, extra high).
// Output: docs/research/sweep-tech-flex.json. The workflow runner provides agent, pipeline, parallel, phase and log.

export const meta = {
  name: 'funny-page-tech-flex-research',
  description: 'Research web pages that are funny for everyone and technically impressive to developers',
  phases: [
    { title: 'Sweep', detail: '4 web research angles on visual wow and developer respect', model: 'haiku' },
    { title: 'Verify', detail: 'check each angle\'s claims against its sources', model: 'haiku' },
  ],
}

const RULES = [
  'Context: a solo web developer wants to build one funny web page, in English, to post on their personal Instagram and X. Two audiences at once: ordinary non-technical people must find it visually striking and laugh, and developers must look at it and think the builder is highly skilled. Today is 2026-12-11.',
  'Use web search and page fetch tools (WebSearch, or the Parallel Search web_search / web_fetch tools found through ToolSearch). Run at least 6 distinct searches and read the strongest sources. Prefer primary sources: the page itself, creator writeups and postmortems, browser and platform documentation.',
  'Never put any personal details about the user or their machine in a search query or request.',
  'Report only what a source supports. Every finding needs a source URL you actually opened. If you could not confirm something, leave it out or mark confidence low. Do not invent traffic numbers.',
  'Keep it tight: at most 12 findings and at most 12 examples, each under 60 words.',
].join('\n')

const FINDINGS = {
  type: 'object',
  properties: {
    findings: { type: 'array', items: { type: 'object', properties: {
      claim: { type: 'string' }, evidence: { type: 'string' }, source_url: { type: 'string' },
      confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    }, required: ['claim', 'evidence', 'source_url', 'confidence'] } },
    examples: { type: 'array', items: { type: 'object', properties: {
      name: { type: 'string' }, url: { type: 'string' }, year: { type: 'string' },
      mechanic: { type: 'string' }, why_it_spread: { type: 'string' }, reach: { type: 'string' },
    }, required: ['name', 'mechanic', 'why_it_spread'] } },
    takeaways: { type: 'array', items: { type: 'string' } },
  },
  required: ['findings', 'examples', 'takeaways'],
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
  { key: 'two-layer-hits', q: 'Web pages that worked on two levels: a silly or delightful surface that ordinary people shared, and engineering that developers admired and discussed (for example One Million Checkboxes and its scaling writeup, neal.fun projects, Bruno Simon\'s 3D portfolio, Every UUID, Wordle-era toys, large shared canvases like r/place clones, and others you find from 2023 to 2026). For each: the joke, the technical feat, and how the developer respect showed up (Hacker News, X threads, writeups).' },
  { key: 'dev-respect', q: 'What makes developers on X and Hacker News respect a web build and its maker: which technical feats get praised (realtime multiplayer at scale, hard constraints, custom rendering, physics, shaders, clever data structures, performance on phones), the role of a short technical writeup or build thread, open source, and visible polish. Also what developers mock as shallow (thin AI wrappers, template sites). Use concrete threads and posts as evidence.' },
  { key: 'browser-wow-2026', q: 'What a browser can do for visual wow on phones as of late 2026: WebGPU support on iOS Safari and Android Chrome, Three.js and its WebGPU renderer, shaders, GPU particle and fluid simulations, physics engines in the browser, device motion and haptics, camera input with on-device face, hand and body tracking (MediaPipe and similar), and on-device AI models in the browser (WebLLM, Transformers.js, built-in browser AI APIs). For each: support status, performance limits on mid-range phones, and permission prompts.' },
  { key: 'in-app-browsers', q: 'Limits of the in-app browsers that open links inside Instagram and X on iOS and Android in 2025 and 2026: WebGL and WebGPU support, camera and microphone access, device motion permission, file download and saving an image to the camera roll, the Web Share API, audio autoplay, and known bugs. What must a page do so that it works when opened from an Instagram story link sticker, an Instagram bio link, or an X post, and how do builders let users save or share a generated image or video from inside those browsers?' },
]

const sweepPrompt = a => RULES + '\n\nYour research angle (' + a.key + '): ' + a.q + '\n\nReturn findings, examples and 3 to 6 takeaways that a page builder can act on.'

const verifyPrompt = (r, a) => [
  'You check research claims. Angle: ' + a.key + '.',
  'For each numbered claim below, open its source URL (WebFetch or the Parallel Search web_fetch tool found through ToolSearch) and check whether the source supports the claim. If the URL fails, run one web search to find another source. Try to refute, not to agree. Browser support claims go stale fast, so check the date of the source.',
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
      examples: r.examples, takeaways: r.takeaways, verified: !!v,
    }
  }
)
const failed = ANGLES.filter((a, i) => !results[i]).map(a => a.key)
if (failed.length) log('Angles that returned nothing: ' + failed.join(', '))
return { angles: results.filter(Boolean), failed }
