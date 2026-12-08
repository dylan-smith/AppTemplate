import { useEffect, useState } from 'react'
import { createProject, listProjects } from './api'
import type { Project } from './api'
import { checkProjectName } from './projectName'
import { ApiError, describeFetchError } from '../api/errors'
import { trackEvent, trackException } from '../telemetry'

// The user's projects for ProjectsPage: loading the list, and creating a project from the name being typed, with the
// busy state and the error message for each.
export function useProjectList() {
  const [projects, setProjects] = useState<Project[]>([])
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    void load()
  }, [])

  async function load() {
    setLoading(true)
    setErrorMessage('')

    try {
      setProjects(await listProjects())
    } catch (error) {
      trackException(error, { operation: 'load' })
      setErrorMessage(describeFetchError(error, 'Unable to load projects.'))
    } finally {
      setLoading(false)
    }
  }

  async function create() {
    const checked = checkProjectName(name)
    if ('message' in checked) {
      setErrorMessage(checked.message)
      return
    }

    setSubmitting(true)
    setErrorMessage('')

    try {
      await createProject(checked.name)
      trackEvent('ProjectCreated')
      setName('')
      await load()
    } catch (error) {
      // A duplicate name is the user's to fix, not a failure to report.
      if (!(error instanceof ApiError)) {
        trackException(error, { operation: 'save' })
      }
      setErrorMessage(describeFetchError(error, 'Unable to save project.'))
    } finally {
      setSubmitting(false)
    }
  }

  return {
    projects,
    name,
    setName,
    loading,
    submitting,
    errorMessage,
    create,
  }
}
