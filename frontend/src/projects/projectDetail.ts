import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { deleteProject, getProject, updateProject } from './api'
import type { Project } from './api'
import { checkProjectName } from './projectName'
import { ApiError, describeFetchError } from '../api/errors'
import { trackEvent, trackException } from '../telemetry'

// One project for ProjectDetailPage: loading it, renaming it to the name being typed, and deleting it, which goes
// back to the list. notFound is set when there is no such project. setProject takes the project back from the
// page's other sections after they change it.
export function useProjectDetail(id: number) {
  const navigate = useNavigate()
  const [project, setProject] = useState<Project | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    // Ignore a response that arrives after the user has left the page.
    let current = true

    async function load() {
      try {
        const loaded = await getProject(id)
        if (!current) {
          return
        }
        if (loaded === null) {
          setNotFound(true)
        } else {
          setProject(loaded)
          setName(loaded.name)
        }
      } catch (error) {
        if (!current) {
          return
        }
        trackException(error, { operation: 'load' })
        setErrorMessage(describeFetchError(error, 'Unable to load project.'))
      } finally {
        if (current) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      current = false
    }
  }, [id])

  async function save() {
    const checked = checkProjectName(name)
    if ('message' in checked) {
      setErrorMessage(checked.message)
      return
    }

    setSubmitting(true)
    setErrorMessage('')

    try {
      const saved = await updateProject(id, checked.name)
      trackEvent('ProjectUpdated')
      setProject(saved)
      setName(saved.name)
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

  async function remove() {
    setDeleting(true)
    setErrorMessage('')

    try {
      await deleteProject(id)
      trackEvent('ProjectDeleted')
      void navigate('/')
    } catch (error) {
      trackException(error, { operation: 'delete' })
      setErrorMessage(describeFetchError(error, 'Unable to delete project.'))
      setDeleting(false)
    }
  }

  return {
    project,
    notFound,
    name,
    setName,
    loading,
    submitting,
    deleting,
    errorMessage,
    save,
    remove,
    setProject,
  }
}
