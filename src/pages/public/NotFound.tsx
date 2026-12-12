import { Compass } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { LinkButton } from '../../components/ui/Button'

export function NotFound() {
  return (
    <div className="container-page py-16">
      <EmptyState
        icon={Compass}
        title="We couldn't find that page"
        body="The link may be broken, or the page may have moved."
        action={<LinkButton to="/">Go to the home page</LinkButton>}
      />
    </div>
  )
}
