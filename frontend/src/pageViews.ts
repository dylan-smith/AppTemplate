import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { trackPageView } from './telemetry'

// One page view for the first load and one for each route change after it, including back and forward.
export function usePageViews() {
  const { pathname } = useLocation()

  useEffect(() => {
    trackPageView()
  }, [pathname])
}
