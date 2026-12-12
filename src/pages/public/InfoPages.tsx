import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LinkButton } from '../../components/ui/Button'
import { env } from '../../lib/env'

function Page({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <div className="container-page max-w-3xl py-14 md:py-20">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-3 font-display text-4xl font-extrabold tracking-[-0.025em] md:text-5xl">{title}</h1>
      {intro && <p className="mt-5 text-lg leading-relaxed text-ink-soft">{intro}</p>}
      <div className="mt-10">{children}</div>
    </div>
  )
}

export function HowItWorks() {
  const { t } = useTranslation()
  const steps = [
    { n: '01', title: t('home.steps.post'), body: t('home.steps.postBody') },
    { n: '02', title: t('home.steps.compare'), body: t('home.steps.compareBody') },
    { n: '03', title: t('home.steps.confirm'), body: t('home.steps.confirmBody') },
    { n: '04', title: t('home.steps.complete'), body: t('home.steps.completeBody') },
  ]
  return (
    <Page eyebrow={t('home.howLabel')} title={t('home.howTitle')}>
      <ol className="border-t border-line">
        {steps.map((s) => (
          <li key={s.n} className="grid gap-2 border-b border-line py-7 sm:grid-cols-[5rem_1fr]">
            <span className="font-display text-sm font-bold tabular-nums text-rose-700">{s.n}</span>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight">{s.title}</h2>
              <p className="mt-2 max-w-xl text-[17px] leading-relaxed text-ink-soft">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <h2 className="mt-12 font-display text-2xl font-bold tracking-tight">Offering your skills</h2>
      <p className="mt-3 text-[17px] leading-relaxed text-ink-soft">
        Providers create a profile, choose their services, travel radius and working days, and verify their identity once
        with a live photo. After that they can apply for nearby requests. Work that needs a qualification, such as electrical
        work or plumbing, also needs a reviewed credential.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <LinkButton to="/register?mode=customer">Post a request</LinkButton>
        <LinkButton to="/register?mode=provider" variant="secondary">Become a provider</LinkButton>
      </div>
    </Page>
  )
}

export function TrustSafety() {
  const { t } = useTranslation()
  const levels = [
    { title: 'Contact confirmed', body: 'The account has a confirmed email address or phone number.' },
    { title: 'Identity and live photo', body: 'Every provider matches a live selfie to a government photo ID before they can apply for work. Sahaja keeps the result of the check, not the document, and never stores Aadhaar numbers.' },
    { title: 'Credentials reviewed', body: 'Certificates and licences are reviewed one by one, and each badge names the service it covers. A reviewed electrician certificate says nothing about tutoring.' },
    { title: 'Work history', body: 'Completed bookings and reviews from both sides build up over time. Reviews can only be left after a booking is completed.' },
  ]
  return (
    <Page eyebrow={t('home.trustLabel')} title={t('home.trustTitle')} intro="Sahaja never describes anyone as “fully verified”. Each badge says exactly what was checked, and nothing more.">
      <ul className="border-t border-line">
        {levels.map((l) => (
          <li key={l.title} className="border-b border-line py-6">
            <h2 className="font-display text-xl font-bold tracking-tight">{l.title}</h2>
            <p className="mt-2 text-[17px] leading-relaxed text-ink-soft">{l.body}</p>
          </li>
        ))}
      </ul>
      <h2 className="mt-12 font-display text-2xl font-bold tracking-tight">What we don't do</h2>
      <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[17px] leading-relaxed text-ink-soft">
        <li>We do not perform criminal background checks.</li>
        <li>We do not handle payments during the pilot. Payments are arranged directly between customers and providers.</li>
        <li>Requests show only your locality, never your exact address, and your precise location is never shown to anyone. Distances are approximate.</li>
      </ul>
      <h2 className="mt-12 font-display text-2xl font-bold tracking-tight">Staying safe</h2>
      <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[17px] leading-relaxed text-ink-soft">
        <li>Each booking starts with a one-time code that only the customer can give the provider.</li>
        <li>Use the Report button on any profile, request or booking if something feels wrong. Reports go to the Sahaja team.</li>
        <li>In an emergency, call 112.</li>
      </ul>
    </Page>
  )
}

export function Contact() {
  const support = env.supportEmail
  return (
    <Page eyebrow="Contact" title="Get in touch." intro="Sahaja is a pilot service for Belagavi. The quickest way to reach us depends on what you need.">
      <ul className="border-t border-line">
        <li className="border-b border-line py-6">
          <h2 className="font-display text-xl font-bold tracking-tight">Report a person, request or booking</h2>
          <p className="mt-2 text-[17px] leading-relaxed text-ink-soft">
            Sign in and use the Report button on the profile, request or booking. Reports reach the Sahaja team with the
            right details attached.
          </p>
        </li>
        <li className="border-b border-line py-6">
          <h2 className="font-display text-xl font-bold tracking-tight">Your account and data</h2>
          <p className="mt-2 text-[17px] leading-relaxed text-ink-soft">
            You can update your details, language and area in Settings after you <Link to="/login" className="link">sign in</Link>.
            The <Link to="/privacy" className="link">privacy policy</Link> explains what we keep and why.
          </p>
        </li>
        <li className="border-b border-line py-6">
          <h2 className="font-display text-xl font-bold tracking-tight">Anything else</h2>
          <p className="mt-2 text-[17px] leading-relaxed text-ink-soft">
            {support ? (
              <>Email <a href={`mailto:${support}`} className="link">{support}</a>. We aim to reply within two working days.</>
            ) : (
              <>A support email address has not been published for this pilot yet. Signed-in users can reach the team through the Report button.</>
            )}
          </p>
        </li>
      </ul>
      <p className="mt-8 text-sm text-muted">In an emergency, call 112. Sahaja is not an emergency service.</p>
    </Page>
  )
}
