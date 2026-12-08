import { StrictMode } from 'react'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import './index.css'
import { routes } from './routes.tsx'
import ErrorBoundary from './ErrorBoundary.tsx'
import { initTelemetry, trackException } from './telemetry.ts'
import { theme } from './theme.ts'

initTelemetry()

// A data router, which navigation blocking (useBlocker) needs.
const router = createBrowserRouter(routes)

// Setting these replaces React's default console logging, so keep logging as well as reporting.
function reportRootError(kind: string) {
  return (error: unknown) => {
    console.error(error)
    trackException(error, { kind })
  }
}

createRoot(document.getElementById('root')!, {
  onUncaughtError: reportRootError('uncaught'),
  onCaughtError: reportRootError('caught'),
  onRecoverableError: reportRootError('recoverable'),
}).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ErrorBoundary>
        <RouterProvider router={router} />
      </ErrorBoundary>
    </ThemeProvider>
  </StrictMode>,
)
