import type { ReactNode, SubmitEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { Link, useParams } from 'react-router'
import type { Project } from './api'
import { useProjectDetail } from './projectDetail'
import NotFoundPage from '../NotFoundPage'
import { parseId } from '../parseId'

// What the route shows on the page below the project's own section. It gets the loaded project, and onProjectChange
// takes the project back after changing it.
type ProjectSections = (
  project: Project,
  onProjectChange: (project: Project) => void,
) => ReactNode

function ProjectDetail({
  id,
  children,
}: {
  id: number
  children?: ProjectSections
}) {
  const {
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
  } = useProjectDetail(id)

  if (notFound) {
    return (
      <NotFoundPage message="That project doesn't exist. It may have been deleted." />
    )
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void save()
  }

  const editing = submitting || deleting

  return (
    <Stack spacing={2}>
      <Box>
        <Button component={Link} to="/">
          ← Back to projects
        </Button>
      </Box>

      {errorMessage && <Alert severity="error">{errorMessage}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress aria-label="Loading" />
        </Box>
      ) : (
        project && (
          <Paper component="section" elevation={2} sx={{ p: 3 }}>
            <Typography
              variant="h5"
              component="h2"
              sx={{ mb: 2, overflowWrap: 'anywhere' }}
            >
              {project.name}
            </Typography>
            <Box
              component="form"
              onSubmit={handleSubmit}
              sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
            >
              <TextField
                id="project-name"
                label="Project name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 200 } }}
                required
              />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <Button type="submit" variant="contained" disabled={editing}>
                  {submitting ? 'Saving…' : 'Save changes'}
                </Button>
                <Button
                  type="button"
                  color="error"
                  variant="outlined"
                  disabled={editing}
                  onClick={() => void remove()}
                >
                  {deleting ? 'Deleting…' : 'Delete'}
                </Button>
              </Stack>
            </Box>
          </Paper>
        )
      )}

      {project && children?.(project, setProject)}
    </Stack>
  )
}

function ProjectDetailPage({ children }: { children?: ProjectSections }) {
  const id = parseId(useParams().id)
  if (id === null) {
    return <NotFoundPage />
  }
  // Keyed by id so going back or forward between two projects starts each one with fresh state.
  return (
    <ProjectDetail key={id} id={id}>
      {children}
    </ProjectDetail>
  )
}

export default ProjectDetailPage
