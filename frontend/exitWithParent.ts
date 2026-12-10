import type { Plugin } from 'vite'

// On Windows, `npm run dev` starts Vite under `cmd.exe /d /s /c vite`. Stopping npm (as an agent's background command
// is stopped) ends cmd.exe but not Vite, which keeps running and holds the checkout's node_modules, so a later
// `npm ci` fails with EPERM. This stops the dev or preview server once the process that started it has gone.
export function exitWithParent(): Plugin {
  return {
    name: 'exit-with-parent',
    configureServer: watchParent,
    configurePreviewServer: watchParent,
  }
}

export function watchParent() {
  const parent = process.ppid
  setInterval(() => {
    try {
      process.kill(parent, 0)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ESRCH') process.exit()
    }
  }, 1000).unref()
}
