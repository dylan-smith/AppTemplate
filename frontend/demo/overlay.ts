// What the demo video draws over the app: a pointer, since a recording shows none, a ring where it presses, a caption
// along the bottom, and a card that covers the page for the title and the ending: the app's logo as its header
// shows it, over a line of text. It runs in the page, before the app's own scripts, so it takes nothing from this
// file's scope. The director (director.ts) drives it through window.__demo.

type Overlay = {
  caption: (text: string, atTop: boolean) => void
  card: (line: string) => void
  hideCard: () => void
}

declare global {
  interface Window {
    __demo?: Overlay
  }
}

// The card is up from the first frame of the tab's first page, so the recording never opens on a blank or half-loaded
// one. A page loaded later in the tab starts uncovered.
// logo is the logo's image, as a data URL.
export function installOverlay(logo: string) {
  const startCovered = sessionStorage.getItem('demo.started') === null
  sessionStorage.setItem('demo.started', 'true')
  const styles = `
    :host { all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;
      font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .pointer { position: absolute; left: 0; top: 0; width: 26px; height: 26px; opacity: 0;
      filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45)); }
    .press { position: absolute; left: 0; top: 0; width: 44px; height: 44px; margin: -22px 0 0 -22px;
      border-radius: 50%; border: 3px solid #f59e0b; opacity: 0; }
    .press.on { animation: press 450ms ease-out; }
    @keyframes press { from { opacity: 0.9; scale: 0.25; } to { opacity: 0; scale: 1; } }
    .caption { position: absolute; left: 50%; bottom: 28px; translate: -50% 12px; max-width: 78%;
      padding: 12px 22px; border-radius: 10px; background: rgba(17, 24, 39, 0.92); color: #fff;
      font-size: 21px; line-height: 1.35; text-align: center; opacity: 0;
      transition: opacity 250ms, translate 250ms; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.3); }
    .caption.on { opacity: 1; translate: -50% 0; }
    .caption.top { bottom: auto; top: 58px; }
    .card { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center;
      justify-content: center; background: #f3f4f6; /* The page's own background (src/theme.ts). */ text-align: center; opacity: 0; transition: opacity 500ms; }
    .card.on { opacity: 1; }
    .card img { width: 520px; height: auto; }
    .card p { margin: 28px 0 0; max-width: 70%; font-size: 26px; line-height: 1.4;
      color: rgba(0, 0, 0, 0.6); }
  `

  const pointerShape = `<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 11h-8l-3.5 8z"
    fill="#111827" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`

  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  const root = host.attachShadow({ mode: 'closed' })
  root.innerHTML = `<style>${styles}</style>
    <div class="caption"></div><div class="press"></div><div class="pointer">${pointerShape}</div>
    <div class="card${startCovered ? ' on' : ''}"><img alt=""><p></p></div>`
  root.querySelector('img')!.src = logo
  const part = (name: string) => root.querySelector<HTMLElement>(`.${name}`)!
  const pointer = part('pointer')
  const press = part('press')
  const caption = part('caption')
  const card = part('card')

  // The app replaces nothing outside <body>, so the overlay outlives every screen of it.
  const attach = () => document.documentElement.append(host)
  if (document.documentElement) {
    attach()
  } else {
    new MutationObserver((_, observer) => {
      if (document.documentElement) {
        observer.disconnect()
        attach()
      }
    }).observe(document, { childList: true })
  }

  const place = (element: HTMLElement, event: MouseEvent) => {
    element.style.translate = `${event.clientX}px ${event.clientY}px`
  }
  document.addEventListener(
    'mousemove',
    (event) => {
      pointer.style.opacity = '1'
      place(pointer, event)
    },
    true,
  )
  document.addEventListener(
    'mousedown',
    (event) => {
      place(press, event)
      press.classList.remove('on')
      // Reading the width restarts the animation when two presses come close together.
      void press.offsetWidth
      press.classList.add('on')
    },
    true,
  )

  window.__demo = {
    caption: (text, atTop) => {
      if (text) {
        caption.textContent = text
        caption.classList.toggle('top', atTop)
      }
      caption.classList.toggle('on', text !== '')
    },
    card: (line) => {
      card.querySelector('p')!.textContent = line
      card.classList.add('on')
    },
    hideCard: () => card.classList.remove('on'),
  }
}
