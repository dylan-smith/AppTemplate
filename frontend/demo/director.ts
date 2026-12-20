import type { Browser, BrowserContext, Locator, Page } from '@playwright/test'
import { sessionStorageEntry } from '../e2e/fixtures'
import { webUrl } from '../e2e/urls'
import { readFileSync } from 'node:fs'
import type { Recording } from './encode'
import { narrate, type Clip } from './narration'
import { installOverlay } from './overlay'

// Uses the app as a person would, slowly enough to follow on video: the pointer glides to what it clicks, text is
// typed a key at a time, and a caption stays up long enough to read and to hear read aloud. The tour (tour.spec.ts)
// is written with these and never with the page's own click and fill, which act at once and leave the pointer where
// it was.

// The window's size in CSS pixels. The app's text is drawn larger than on a screen (see playwright.demo.config.ts), so
// it reads at the size a video is usually watched.
const viewport = { width: 1280, height: 720 }

const videoSize = { width: 1920, height: 1080 }

type Point = { x: number; y: number }

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// The logo the app's header draws, as a data URL, read from the app's own file so the cards change when it does.
function logo() {
  const image = readFileSync(new URL('../src/assets/logo.svg', import.meta.url))
  return `data:image/svg+xml;base64,${image.toString('base64')}`
}

// How long a caption of this length takes to read, for someone seeing the screen for the first time.
function readingTime(text: string) {
  return Math.max(2200, 900 + text.length * 55)
}

export class Director {
  private pointer: Point = { x: viewport.width / 2, y: viewport.height / 2 }
  private captionUntil = 0
  readonly page: Page
  private readonly context: BrowserContext
  // When the recording started, and how much of its start is from before the page was there to cover.
  private readonly recordingFrom: number
  private readonly leadInSeconds: number
  private readonly narrationDir: string
  // What is said, and how far into the recording each line starts.
  private readonly narration: Recording['narration'] = []

  private constructor(
    page: Page,
    context: BrowserContext,
    recordingFrom: number,
    narrationDir: string,
  ) {
    this.page = page
    this.context = context
    this.recordingFrom = recordingFrom
    this.leadInSeconds = (Date.now() - recordingFrom) / 1000
    this.narrationDir = narrationDir
  }

  // Opens the app at path, signed in as a test user of that name, with the recording running and the card covering the
  // page. A new user has the sample project and nothing else. The sound files of what is said are kept in
  // narrationDir.
  static async start(
    browser: Browser,
    userName: string,
    videoDir: string,
    narrationDir: string,
    path = '/',
  ) {
    const context = await browser.newContext({
      baseURL: webUrl,
      viewport,
      recordVideo: { dir: videoDir, size: videoSize, fps: 30 },
      storageState: {
        cookies: [],
        origins: [
          { origin: webUrl, localStorage: [sessionStorageEntry(userName)] },
        ],
      },
    })
    await context.addInitScript(installOverlay, logo())
    const recordingFrom = Date.now()
    const page = await context.newPage()
    await page.goto(path)
    return new Director(page, context, recordingFrom, narrationDir)
  }

  async pause(ms: number) {
    await sleep(ms)
  }

  // Says the text from now, when there is a voice (see narration.ts), and returns how long that takes or the text
  // takes to read, whichever is longer.
  private say(text: string, clip: Clip | undefined) {
    if (!clip) {
      return readingTime(text)
    }
    this.narration.push({
      file: clip.file,
      atSeconds: (Date.now() - this.recordingFrom) / 1000 - this.leadInSeconds,
    })
    return Math.max(readingTime(text), clip.seconds * 1000 + 500)
  }

  // Shows the card over the page, the logo with a line of text under it, for long enough to read. The video ends on
  // one, and hideCard takes it away.
  async card(line: string) {
    const text = `AppTemplate. ${line}`
    const clip = await narrate(text, this.narrationDir)
    await this.caption('')
    await this.page.evaluate((line) => window.__demo?.card(line), line)
    await sleep(600)
    await sleep(this.say(text, clip))
  }

  async hideCard() {
    await this.page.evaluate(() => window.__demo?.hideCard())
    await sleep(700)
  }

  // Changes the caption, once the one before it has been up long enough to read. An empty text takes it away. It
  // covers the bottom of the window, so put it at the top, under the header, when the bottom is where the scene
  // happens.
  async caption(text: string, at: 'bottom' | 'top' = 'bottom') {
    // Asked for while the caption before it is still up, so the wait for the voice is never on screen.
    const [clip] = await Promise.all([
      text ? narrate(text, this.narrationDir) : undefined,
      sleep(Math.max(0, this.captionUntil - Date.now())),
    ])
    await this.page.evaluate(
      ([text, atTop]) => window.__demo?.caption(text, atTop),
      [text, at === 'top'] as const,
    )
    this.captionUntil = text ? Date.now() + this.say(text, clip) : 0
    await sleep(text ? 700 : 300)
  }

  // Glides the pointer to a point, at a speed that depends on how far it is.
  async moveTo(to: Point) {
    const from = this.pointer
    const distance = Math.hypot(to.x - from.x, to.y - from.y)
    const steps = Math.max(8, Math.min(45, Math.round(distance / 18)))
    for (let step = 1; step <= steps; step++) {
      const t = step / steps
      // Eases in and out, as a hand does.
      const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
      await this.page.mouse.move(
        from.x + (to.x - from.x) * eased,
        from.y + (to.y - from.y) * eased,
      )
      await sleep(14)
    }
    this.pointer = to
  }

  // Moves the pointer to the window's edge, off whatever it would otherwise highlight while the keyboard is used.
  async rest() {
    await this.moveTo({ x: viewport.width - 12, y: viewport.height * 0.55 })
  }

  // The middle of what the locator finds, scrolled into view first.
  async centre(target: Locator): Promise<Point> {
    await target.scrollIntoViewIfNeeded()
    // A menu or a panel grows into place, so wait until what is pointed at has stopped moving.
    let last = ''
    for (;;) {
      const box = await target.boundingBox()
      if (!box) {
        throw new Error(`Nothing to point at: ${target.toString()}`)
      }
      const now = JSON.stringify(box)
      if (now === last) {
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      }
      last = now
      await sleep(120)
    }
  }

  async hover(target: Locator, lingerMs = 900) {
    await this.moveTo(await this.centre(target))
    await sleep(lingerMs)
  }

  async click(target: Locator) {
    await this.clickAt(await this.centre(target))
  }

  // Clicks a point of the window, for a place on a drawing that no locator names.
  async clickAt(point: Point) {
    await this.moveTo(point)
    await sleep(180)
    await this.page.mouse.down()
    await sleep(70)
    await this.page.mouse.up()
    await sleep(550)
  }

  async drag(from: Point, to: Point) {
    await this.moveTo(from)
    await sleep(200)
    await this.page.mouse.down()
    await this.moveTo(to)
    await sleep(200)
    await this.page.mouse.up()
    await sleep(500)
  }

  // Clicks a field and types into it, replacing what it holds.
  async type(target: Locator, text: string) {
    await this.click(target)
    await this.page.keyboard.press('ControlOrMeta+A')
    await this.page.keyboard.type(text, { delay: 65 })
    await sleep(350)
  }

  // Clicks a field and sets its value at once, for one that can't be typed into a key at a time, such as a date.
  async fill(target: Locator, value: string) {
    await this.click(target)
    await target.fill(value)
    await sleep(500)
  }

  // Types into the field that has the focus, as after a Tab.
  async keys(text: string) {
    await this.page.keyboard.type(text, { delay: 65 })
    await sleep(250)
  }

  async press(key: string) {
    await this.page.keyboard.press(key)
    await sleep(300)
  }

  // Ends the recording and returns the video's path, how much of its start to cut, and what is said over the rest.
  async finish(): Promise<Recording> {
    await this.caption('')
    const video = this.page.video()
    await this.context.close()
    if (!video) {
      throw new Error('The page was not recorded.')
    }
    return {
      path: await video.path(),
      leadInSeconds: this.leadInSeconds,
      narration: this.narration,
    }
  }
}
