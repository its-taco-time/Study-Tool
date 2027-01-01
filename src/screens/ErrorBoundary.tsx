import { Component, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { paths } from './paths'

/**
 * Keeps an error while drawing its children from blanking the whole app. It shows `fallback`
 * in their place, and tries them again once the learner goes somewhere else.
 */
export function ErrorBoundary({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  // An address typed by hand has no key of its own, so the path and search count too.
  const { key, pathname, search } = useLocation()
  return (
    <Boundary locationKey={`${key}|${pathname}${search}`} fallback={fallback}>
      {children}
    </Boundary>
  )
}

interface BoundaryProps {
  locationKey: string
  fallback: ReactNode
  children: ReactNode
}

/** React catches drawing errors only through a class. It logs them itself. */
class Boundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(previous: BoundaryProps) {
    // Resetting before drawing would lose the failure of the new screen, and resetting by key would restart working screens.
    // oxlint-disable-next-line react/no-did-update-set-state
    if (this.state.failed && previous.locationKey !== this.props.locationKey) this.setState({ failed: false })
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** Shown in place of a screen that failed. */
export function BrokenScreen() {
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-muted-foreground">
        This page could not be shown. Your saved answers are still on this device.
      </p>
      <Button asChild>
        <Link to={paths.home()}>Go to Certifications</Link>
      </Button>
    </div>
  )
}
