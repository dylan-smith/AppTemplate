import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

// Turns the browser's recording into the files the demo video is delivered and reviewed as: an MP4 that plays
// everywhere, and a still every two seconds, alone and nine to a sheet, to check the video without watching it. Both
// need ffmpeg on the PATH, which also lays the narration over the video. Without it the recording is copied out as it
// is, a WebM, which browsers play.

// What the director hands over when the tour ends: the browser's recording, how much of its start to cut, and the
// narration, each line's sound file with how far into the video it starts.
export type Recording = {
  path: string
  leadInSeconds: number
  narration: { file: string; atSeconds: number }[]
}

function ffmpeg(args: string[]) {
  const run = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], {
    encoding: 'utf8',
  })
  if (run.error) {
    return false
  }
  if (run.status !== 0) {
    throw new Error(`ffmpeg failed: ${run.stderr}`)
  }
  return true
}

export function encode(
  { path, leadInSeconds, narration }: Recording,
  outDir: string,
) {
  const frames = join(outDir, 'frames')
  rmSync(frames, { recursive: true, force: true })
  mkdirSync(frames, { recursive: true })
  const video = join(outDir, 'apptemplate-demo.mp4')
  // Each line is held back to its moment, and the lines are then mixed into one track.
  const delayed = narration.map(({ atSeconds }, index) => {
    const ms = Math.max(0, Math.round(atSeconds * 1000))
    return `[${index + 1}:a]adelay=${ms}:all=1[a${index}]`
  })
  const mix = `${narration.map((_, index) => `[a${index}]`).join('')}amix=inputs=${narration.length}:normalize=0[voice]`
  const sound =
    narration.length > 0
      ? [
          ...['-filter_complex', [...delayed, mix].join(';')],
          ...['-map', '0:v', '-map', '[voice]', '-c:a', 'aac', '-b:a', '160k'],
        ]
      : ['-an']
  const encoded = ffmpeg([
    ...['-ss', leadInSeconds.toFixed(2), '-i', path],
    ...narration.flatMap(({ file }) => ['-i', file]),
    ...['-c:v', 'libx264', '-preset', 'slow', '-crf', '20'],
    // The pixel format and the faststart flag are what make it play in every browser and player, and from a link.
    ...['-pix_fmt', 'yuv420p', '-movflags', '+faststart', ...sound, video],
  ])
  if (!encoded) {
    const copy = join(outDir, 'apptemplate-demo.webm')
    copyFileSync(path, copy)
    return { video: copy, frames: undefined }
  }
  ffmpeg([
    ...['-i', video, '-vf', 'fps=1/2,scale=960:-1', '-q:v', '4'],
    join(frames, '%03d.jpg'),
  ])
  ffmpeg([
    ...['-i', video, '-vf', 'fps=1/2,scale=640:-1,tile=3x3', '-q:v', '3'],
    join(frames, 'sheet-%02d.jpg'),
  ])
  return { video, frames }
}
