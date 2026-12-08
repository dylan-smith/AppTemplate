import { disableGoogleAutoSelect } from './google'
import { setSession } from './session'

export function signOut() {
  disableGoogleAutoSelect()
  setSession(null)
}
