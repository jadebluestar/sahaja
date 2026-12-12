import { AlertTriangle, FileBadge, Info, UserCheck } from 'lucide-react'
import { useCategories } from '../../hooks/useReference'
import { CategoryIcon } from '../../components/domain/CategoryIcon'
import { Badge } from '../../components/ui/Badge'
import { Spinner } from '../../components/ui/Spinner'
import { LinkButton } from '../../components/ui/Button'
import { useAuth } from '../../auth/AuthProvider'

const excluded = [
  'Medical treatment and nursing',
  'Medication administration',
  'Emergency services',
  'Intimate personal care',
  'Hazardous construction or work at height',
  "Tasks involving another person's money or banking credentials",
  'Electrical work by unqualified providers',
  'Driving without a reviewed licence and identity check',
]

export function Services() {
  const { groups, isLoading } = useCategories()
  const { user } = useAuth()
  return (
    <div className="container-page py-14">
      <p className="eyebrow">Service categories</p>
      <h1 className="mt-2 text-4xl font-bold">What you can find on Sahaja</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        Not every service carries the same risk. Some services need a reviewed credential before a provider can apply.
      </p>
      <div className="mt-6 flex flex-wrap gap-4 text-sm text-ink-soft">
        <span className="inline-flex items-center gap-1.5"><Badge tone="warn">Credential required</Badge> Providers need an approved credential for this service</span>
        <span className="inline-flex items-center gap-1.5"><Badge tone="info">Extra care</Badge> Agree on details carefully</span>
      </div>

      {isLoading && <Spinner />}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {groups.map(({ group, services }) => (
          <section key={group.id} id={group.slug} className="card scroll-mt-24 p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-md bg-blush-50 text-rose-700"><CategoryIcon name={group.icon} /></span>
              <div>
                <h2 className="text-lg font-semibold">{group.name}</h2>
                {group.description && <p className="text-sm text-muted">{group.description}</p>}
              </div>
            </div>
            <ul className="mt-4 divide-y divide-line">
              {services.map((s) => (
                <li key={s.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{s.name}</span>
                    {s.requires_credential && <Badge tone="warn" icon={<FileBadge className="size-3" />}>Credential required</Badge>}
                    {s.requires_identity && <Badge tone="warn" icon={<UserCheck className="size-3" />}>Identity check required</Badge>}
                    {s.risk_level === 'elevated' && <Badge tone="info">Extra care</Badge>}
                  </div>
                  {s.description && <p className="mt-0.5 text-sm text-ink-soft">{s.description}</p>}
                  {s.credential_hint && <p className="mt-1 flex gap-1.5 text-sm text-muted"><Info className="mt-0.5 size-3.5 shrink-0" />{s.credential_hint}</p>}
                  {s.safety_note && <p className="mt-1 flex gap-1.5 text-sm text-warn-700"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />{s.safety_note}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className="mt-10 rounded-lg border border-line bg-surface p-6">
        <h2 className="text-lg font-semibold">Not offered during the pilot</h2>
        <p className="mt-1 text-sm text-muted">These services need regulation, training or safeguards that Sahaja does not yet provide.</p>
        <ul className="mt-4 grid gap-2 text-sm text-ink-soft sm:grid-cols-2">
          {excluded.map((e) => <li key={e} className="flex gap-2"><span aria-hidden className="text-muted">—</span>{e}</li>)}
        </ul>
      </section>

      <div className="mt-10">
        <LinkButton to={user ? '/app/customer/requests/new' : '/register?mode=customer'}>Post a request</LinkButton>
      </div>
    </div>
  )
}
