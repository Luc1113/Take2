import { isUpcoming, NEXT_EVENT } from "../../lib/nextEvent";
import { SignupForm } from "./SignupForm";

export function NextStop() {
  const upcoming = isUpcoming(new Date());

  return (
    <section id="mailing-list" className="border-b border-white/10 bg-black px-5 py-16 sm:px-6 md:py-20">
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="font-['Bebas_Neue'] text-6xl leading-none tracking-wider md:text-7xl">
            Where Are We <span className="text-red-600">Next?</span>
          </h2>
          <div className="mt-5 h-0.5 w-16 bg-red-600" />

          {upcoming ? (
            <>
              <p className="mt-8 font-['Bebas_Neue'] text-4xl leading-none tracking-wide md:text-5xl">{NEXT_EVENT.name}</p>
              <dl className="mt-6 space-y-5 text-lg">
                <div>
                  <dt className="font-['Oswald'] text-sm uppercase tracking-[0.1em] text-white/60">Date</dt>
                  <dd className="mt-1"><time dateTime={NEXT_EVENT.starts}>{NEXT_EVENT.dateLabel}</time></dd>
                </div>
                <div>
                  <dt className="font-['Oswald'] text-sm uppercase tracking-[0.1em] text-white/60">Time</dt>
                  <dd className="mt-1">{NEXT_EVENT.timeLabel}</dd>
                </div>
                <div>
                  <dt className="font-['Oswald'] text-sm uppercase tracking-[0.1em] text-white/60">Address</dt>
                  <dd className="mt-1">
                    <address className="not-italic">{NEXT_EVENT.street}<br />{NEXT_EVENT.city}</address>
                    <a href={NEXT_EVENT.mapUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-base text-red-500 underline underline-offset-4 transition-colors hover:text-red-400">
                      Get directions
                    </a>
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <p className="mt-8 max-w-md text-lg leading-8 text-white/75">
              Next stop coming soon. Join the list and you&apos;ll hear about it first.
            </p>
          )}
        </div>
        <SignupForm />
      </div>
    </section>
  );
}
