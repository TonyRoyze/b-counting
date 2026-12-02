import type { Ref } from "react"
import { PanelLeft, Settings2 } from 'lucide-react'
import { IconButton } from './ui/icon-button'
import { Separator } from './ui/separator'
import { views, type WorkspaceView } from './sidebar/OrganizationNavigation'
import { Button } from './ui/button'

export function WorkspacePageHeader({ headingRef, view, organizationName, accountName, onToggleSidebar, onSettings, onSignOut }: {
  headingRef?: Ref<HTMLHeadingElement>
  onSignOut?: () => Promise<void>
  organizationName: string
  accountName?: string
  view: WorkspaceView
  onToggleSidebar: () => void
  onSettings: () => void
}) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 px-4">
      <IconButton label="Toggle sidebar" onClick={onToggleSidebar}><PanelLeft /></IconButton>
      <Separator orientation="vertical" className="h-4" />
      <span className="hidden text-sm text-muted-foreground sm:inline">{organizationName}</span>
      <span className="hidden text-muted-foreground sm:inline" aria-hidden="true">/</span>
      <h1 ref={headingRef} tabIndex={-1} className="flex-1 text-sm font-medium">{accountName ?? views[view].title}</h1>
      <IconButton label="Appearance settings" onClick={onSettings}><Settings2 /></IconButton>
      {onSignOut && <Button variant="ghost" size="sm" onClick={() => void onSignOut()}>Sign out</Button>}
    </header>
  )
}
