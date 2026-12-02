import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '../ui/empty'
import { views, type WorkspaceView } from '../sidebar/OrganizationNavigation'

export function LedgerEmptyState({ view }: { view: WorkspaceView }) {
  const { icon: Icon, description } = views[view]
  const title = view === 'summary' ? 'A fresh perspective on your books' : view === 'uncategorized' ? 'Everything in its place' : 'Your books start here'
  return (
    <Empty size="hero" className="mx-auto w-full max-w-3xl">
      <EmptyHeader className="max-w-xl">
        <EmptyMedia variant="icon"><Icon /></EmptyMedia>
        <EmptyTitle className="font-medium tracking-tight">{title}</EmptyTitle>
        <EmptyDescription className="mt-3! text-base!">{description}</EmptyDescription>
        <p className="mt-6 text-sm text-muted-foreground">{view === 'uncategorized' ? 'There are no entries waiting for a category.' : 'No transactions yet. Your entries will appear here.'}</p>
      </EmptyHeader>
    </Empty>
  )
}
