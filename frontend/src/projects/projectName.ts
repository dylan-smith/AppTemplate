// The project name the user typed, trimmed and ready to send, or the message to show when it is empty.
export function checkProjectName(
  name: string,
): { name: string } | { message: string } {
  const trimmedName = name.trim()
  if (!trimmedName) {
    return { message: 'Project name is required.' }
  }
  return { name: trimmedName }
}
