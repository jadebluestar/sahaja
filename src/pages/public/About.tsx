import { LinkButton } from '../../components/ui/Button'

export function About() {
  return (
    <div className="container-page max-w-3xl py-14">
      <p className="eyebrow">About Sahaja</p>
      <h1 className="mt-2 text-4xl font-bold">Help that is close to home.</h1>
      <div className="mt-6 flex flex-col gap-4 text-[17px] leading-relaxed text-ink-soft">
        <p>
          <em>Sahaja</em> means natural or effortless. We are building a simple way for people in Belagavi to find
          reliable help nearby, and for people with skills to find local work that fits around their lives.
        </p>
        <p>
          Sahaja is not only a labour marketplace. A homeowner may need an electrician, a bakery may need an extra pair of
          hands for two busy hours, a parent may need an evening tutor, and a student may want to offer English practice.
          Customers and providers use separate accounts, and every provider verifies their identity with a live photo before taking work.
        </p>
        <h2 className="pt-4 text-2xl font-bold text-ink">What we believe</h2>
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li><strong className="text-ink">The customer decides.</strong> We do not rank providers with a hidden algorithm. You see the facts and choose.</li>
          <li><strong className="text-ink">Trust must be specific.</strong> Each verification badge says exactly what was checked, and nothing more.</li>
          <li><strong className="text-ink">Less data is safer data.</strong> We keep verification results, not identity documents, and we never store Aadhaar numbers.</li>
          <li><strong className="text-ink">Some work needs qualifications.</strong> Electrical work, plumbing, appliance repair and driving need a reviewed credential.</li>
        </ul>
        <h2 className="pt-4 text-2xl font-bold text-ink">Pilot scope</h2>
        <p>
          During the Belagavi pilot, payments are arranged directly between customers and providers. Sahaja does not
          handle money, and does not offer medical care, nursing, medication, intimate personal care, emergency services,
          hazardous construction, or tasks that involve another person's banking credentials or money.
        </p>
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <LinkButton to="/register">Create an account</LinkButton>
        <LinkButton to="/services" variant="secondary">Browse services</LinkButton>
      </div>
    </div>
  )
}
