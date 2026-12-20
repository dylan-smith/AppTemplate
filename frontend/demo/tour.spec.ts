import { expect, test } from '@playwright/test'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Director } from './director'
import { encode } from './encode'
import { narrated } from './narration'

// The demo video's storyboard: what the video shows, in order, and what its captions say. Each scene is a function,
// and the test at the end plays them. How to change it and record it again is in .claude/skills/demo-video/SKILL.md.

const outDir = fileURLToPath(new URL('./out', import.meta.url))

const firstProject = 'Kitchen renovation'
const secondProject = 'Garden shed'
const renamedProject = 'Garden studio'

async function createProjects(d: Director) {
  const { page } = d
  await d.caption('Everything you make is kept in a project. Create one.')
  await d.type(page.getByLabel('Project name'), firstProject)
  await d.click(page.getByRole('button', { name: 'Create project' }))
  await expect(
    page.getByRole('link', { name: firstProject, exact: true }),
  ).toBeVisible()

  await d.caption('Add as many as you need. They are listed by name.')
  await d.type(page.getByLabel('Project name'), secondProject)
  await d.click(page.getByRole('button', { name: 'Create project' }))
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await d.hover(page.getByRole('link', { name: secondProject, exact: true }))
}

async function renameProject(d: Director) {
  const { page } = d
  await d.caption('Open a project to change it.')
  await d.click(page.getByRole('link', { name: secondProject, exact: true }))
  await expect(
    page.getByRole('heading', { name: secondProject, exact: true }),
  ).toBeVisible()
  await d.type(page.getByLabel('Project name'), renamedProject)
  await d.click(page.getByRole('button', { name: 'Save changes' }))
  await expect(
    page.getByRole('heading', { name: renamedProject, exact: true }),
  ).toBeVisible()
  await d.rest()
  await d.pause(1000)

  await d.caption('Your projects are yours alone, wherever you sign in.')
  await d.click(page.getByRole('link', { name: 'Back to projects' }))
  await d.hover(page.getByRole('link', { name: renamedProject, exact: true }))
}

test('records the demo video', async ({ browser }, testInfo) => {
  const d = await Director.start(
    browser,
    'Alex Rivera',
    testInfo.outputPath('recording'),
    join(outDir, 'narration'),
  )

  try {
    await d.card('A starting point for new apps.')
    await d.hideCard()
    await createProjects(d)
    await renameProject(d)
    await d.card('Sign in and create your first project.')
    await d.pause(1200)
  } catch (error) {
    // What the screen showed when a step found nothing to act on.
    await d.page.screenshot({ path: join(outDir, 'failed.png') })
    throw error
  }

  const { path, leadInSeconds, spoken } = await d.finish()
  const made = encode(path, leadInSeconds, spoken, outDir)
  console.log(`Demo video: ${made.video}`)
  console.log(
    narrated
      ? 'Narrated by Azure text to speech.'
      : 'Silent: AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are not set.',
  )
  console.log(`Stills: ${made.frames ?? 'none: ffmpeg is not installed'}`)
})
