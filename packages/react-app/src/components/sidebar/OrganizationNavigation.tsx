import { BookOpen, ChartNoAxesColumn, CircleHelp, Users } from 'lucide-react'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'

export const views = {
  members: { title: "Members", icon: Users, description: "Membership fees and payments." },
  ledger: { title: 'Ledger', icon: BookOpen, description: 'All your income and expenses, together.' },
  summary: { title: 'Summary', icon: ChartNoAxesColumn, description: 'A clear view of what comes in and goes out.' },
  uncategorized: { title: 'Uncategorized', icon: CircleHelp, description: 'Find the entries that still need a category.' },
} as const
export type WorkspaceView = keyof typeof views

export function OrganizationNavigation({ view, onNavigate, search, uncategorizedCount, accountSelected }: {
  view: WorkspaceView
  onNavigate: (view: WorkspaceView) => void
  search: string
  uncategorizedCount: number
  accountSelected: boolean
}) {
  const matches = Object.entries(views).filter(([, item]) => item.title.toLowerCase().includes(search.toLowerCase().trim()))
  return (
    <nav aria-label="Accounting" className="space-y-1">
      {matches.map(([id, item]) => (
        <Button key={id} variant="ghost" className="h-9 w-full justify-start px-3 text-sm aria-[current=page]:bg-background aria-[current=page]:shadow-xs"
          aria-current={!accountSelected && view === id ? 'page' : undefined} onClick={() => onNavigate(id as WorkspaceView)}>
          <item.icon className="size-4 text-muted-foreground" />
          <span className="flex-1 text-left font-normal">{item.title}</span>
          {id === 'uncategorized' && <Badge variant="secondary" className="text-[10px]">{uncategorizedCount}</Badge>}
        </Button>
      ))}
    </nav>
  )
}
