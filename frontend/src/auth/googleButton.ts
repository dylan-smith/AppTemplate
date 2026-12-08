import { useEffect, useRef, useState } from 'react'
import { googleClientId } from '../config'
import { loadGoogleIdentity, sessionFromGoogleCredential } from './google'
import { setSession } from './session'

// Loads Google sign-in and draws its button in the element given buttonRef, with error set if it couldn't load.
export function useGoogleButton() {
  const buttonRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadGoogleIdentity()
      .then((google) => {
        if (cancelled || buttonRef.current === null) {
          return
        }
        google.initialize({
          client_id: googleClientId,
          callback: ({ credential }) =>
            setSession(sessionFromGoogleCredential(credential)),
          // Signs a returning user straight back in, for example when their sign-in expires mid-session.
          auto_select: true,
          use_fedcm_for_prompt: true,
        })
        google.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'pill',
        })
        google.prompt()
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            "Google sign-in couldn't load. Check your connection and reload the page.",
          )
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { buttonRef, error }
}
