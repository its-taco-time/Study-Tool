import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'

export interface Crumb {
  label: string
  to: string
}

/** The trail back up the content hierarchy, then the screen's heading. */
export function PageHeader({ trail, title, children }: { trail: Crumb[]; title: string; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3">
      {trail.length > 0 && (
        <Breadcrumb>
          <BreadcrumbList>
            {trail.map((crumb) => (
              <Fragment key={crumb.to}>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to={crumb.to}>{crumb.label}</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </Fragment>
            ))}
            <BreadcrumbItem>
              <BreadcrumbPage>{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      )}
      <h1 className="font-heading text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </header>
  )
}
