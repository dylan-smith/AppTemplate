import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// The demo video's voice: each caption and card line read aloud by Azure's text to speech. It needs a Speech resource's
// key and region in AZURE_SPEECH_KEY and AZURE_SPEECH_REGION. Without them the video is recorded silent, with its
// captions only.

// DEMO_VOICE chooses another of Azure's voices.
const voice = process.env.DEMO_VOICE ?? 'en-US-AndrewMultilingualNeural'

// What the voice gets wrong when it reads the text as written, and what to say in its place: a web address, and any
// name or term of the app's that it stumbles on. The app's own name is the likeliest, since every card says it: for
// an app called TrailLog, [/TrailLog/g, 'Trail Log'].
const pronunciations: [RegExp, string][] = [[/\.com\b/g, ' dot com']]

// 24 kHz, 16-bit, one channel: what the file is asked for as, and so how many bytes a second of it takes.
const format = 'riff-24khz-16bit-mono-pcm'
const bytesPerSecond = 24_000 * 2

export type Clip = { file: string; seconds: number }

// The Speech resource to ask, or undefined when the environment names none.
const speech =
  process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION
    ? {
        key: process.env.AZURE_SPEECH_KEY,
        region: process.env.AZURE_SPEECH_REGION,
      }
    : undefined

export const narrated = speech !== undefined

const escaped = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function asSaid(text: string) {
  return pronunciations.reduce(
    (said, [written, sound]) => said.replace(written, sound),
    text,
  )
}

function clipOf(file: string, audio: Buffer): Clip {
  // The samples follow the header's "data" tag and their four-byte length.
  const samplesFrom = audio.indexOf('data') + 8
  return { file, seconds: (audio.length - samplesFrom) / bytesPerSecond }
}

// The sound file kept from an earlier recording, or undefined when there is none.
function kept(file: string) {
  try {
    return readFileSync(file)
  } catch {
    return undefined
  }
}

// A sound file starts with these two tags. Anything else the service answers with is not kept.
const isSound = (answer: Buffer) =>
  answer.subarray(0, 4).toString('latin1') === 'RIFF' &&
  answer.subarray(8, 12).toString('latin1') === 'WAVE'

// The text read aloud, as a sound file in dir, or undefined when there is no key to ask with. A file is kept and used
// again for the same words in the same voice, so a second recording asks only for the lines that changed.
export async function narrate(
  text: string,
  dir: string,
): Promise<Clip | undefined> {
  if (!speech) {
    return undefined
  }
  const words = asSaid(text)
  const name = createHash('sha256').update(`${voice}\n${words}`).digest('hex')
  const file = join(dir, `${name.slice(0, 16)}.wav`)
  const earlier = kept(file)
  if (earlier) {
    return clipOf(file, earlier)
  }
  const response = await fetch(
    `https://${speech.region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': speech.key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': format,
        'User-Agent': 'demo-video',
      },
      body: `<speak version="1.0" xml:lang="en-US"><voice name="${voice}">${escaped(words)}</voice></speak>`,
    },
  )
  if (!response.ok) {
    throw new Error(
      `Azure text to speech answered ${response.status} ${response.statusText} for "${text}".`,
    )
  }
  const audio = Buffer.from(await response.arrayBuffer())
  if (!isSound(audio)) {
    throw new Error(`Azure text to speech sent no sound file for "${text}".`)
  }
  mkdirSync(dir, { recursive: true })
  writeFileSync(file, audio)
  return clipOf(file, audio)
}
