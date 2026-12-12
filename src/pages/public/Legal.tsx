import type { ReactNode } from 'react'
import { Alert } from '../../components/ui/Alert'

function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="container-page max-w-3xl py-14">
      <h1 className="text-4xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
      <Alert tone="info" className="mt-6">
        This is a pilot version written in plain language. It must be reviewed by a qualified legal professional before Sahaja launches publicly.
      </Alert>
      <div className="mt-8 flex flex-col gap-6 text-[16px] leading-relaxed text-ink-soft [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
        {children}
      </div>
    </div>
  )
}

export function Privacy() {
  return (
    <LegalPage title="Privacy policy" updated="12 December 2026">
      <section>
        <h2>What we collect</h2>
        <ul>
          <li>Account details: your name, email address and, if you choose to verify it, your phone number.</li>
          <li>Profile details you add: your locality, a short bio, a profile photo, skills, services and availability.</li>
          <li>Requests, applications, bookings, reviews and reports you create on Sahaja.</li>
          <li>Credential documents you upload for review (certificates, licences, work samples).</li>
          <li>For a manual identity check: your legal name, the document type, the last four characters of the document number, and the document image for review.</li>
        </ul>
      </section>
      <section>
        <h2>What we do not collect</h2>
        <ul>
          <li>We never store Aadhaar numbers or Aadhaar images.</li>
          <li>We do not store card, bank or UPI credentials. Payments are arranged directly between users during the pilot.</li>
          <li>We do not track your live location. Distances are approximate, based on the locality you choose.</li>
        </ul>
      </section>
      <section>
        <h2>How we use and protect it</h2>
        <ul>
          <li>Your exact address is never shown on public requests. Requests show only the locality.</li>
          <li>Verified phone numbers are shared only between the two people in a confirmed booking.</li>
          <li>Credential and identity documents are stored in private storage that only you and authorised Sahaja reviewers can open, through links that expire after a minute.</li>
          <li>Identity documents are deleted after a reviewer records a decision. We keep only the outcome, the date and the reviewer reference.</li>
          <li>Administrative actions such as approvals and suspensions are recorded in an audit log.</li>
        </ul>
      </section>
      <section>
        <h2>Your choices</h2>
        <p>
          You can update your profile, remove pending credentials and delete notifications at any time. To delete your
          account and associated data, contact the Sahaja team. We aim to follow the principles of India's Digital Personal
          Data Protection Act, 2023, including purpose limitation and data minimisation.
        </p>
      </section>
    </LegalPage>
  )
}

export function Terms() {
  return (
    <LegalPage title="Terms of service" updated="12 December 2026">
      <section>
        <h2>What Sahaja is</h2>
        <p>
          Sahaja is a platform that helps people find and offer local services. Sahaja is not the employer of providers and
          is not a party to the agreement between a customer and a provider.
        </p>
      </section>
      <section>
        <h2>Eligibility</h2>
        <ul>
          <li>You must be 18 or older to create an account.</li>
          <li>Give accurate information. Do not impersonate anyone or upload documents that are not yours.</li>
        </ul>
      </section>
      <section>
        <h2>Bookings and payment</h2>
        <ul>
          <li>The price is agreed between the customer and the provider through the application.</li>
          <li>During the pilot, payment is arranged directly between the parties. Sahaja does not process payments.</li>
          <li>Bookings can be cancelled before work starts, with a reason. After work starts, either party can raise an issue for review.</li>
        </ul>
      </section>
      <section>
        <h2>Verification</h2>
        <p>
          Verification badges describe specific checks only. A badge is not a guarantee of quality, safety or conduct, and
          Sahaja does not currently perform criminal background checks. Use your own judgement.
        </p>
      </section>
      <section>
        <h2>Services not allowed</h2>
        <ul>
          <li>Medical treatment, nursing, medication administration and intimate personal care.</li>
          <li>Emergency services, hazardous construction and work at height.</li>
          <li>Tasks involving another person's money or banking credentials.</li>
          <li>Regulated work (for example, electrical work or driving) without the reviewed credential required by Sahaja.</li>
        </ul>
      </section>
      <section>
        <h2>Conduct and moderation</h2>
        <p>
          Harassment, fraud, discrimination and unsafe behaviour are not allowed. Sahaja may suspend accounts after
          reviewing reports. In an emergency, call 112.
        </p>
      </section>
    </LegalPage>
  )
}
