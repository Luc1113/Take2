import { eventLabels, isEventUpcoming, newYorkTime } from "../../lib/content";
import { useCopy, useGeneral } from "../../lib/useContent";
import { SignupForm } from "./SignupForm";

const term = "font-['Oswald'] text-sm uppercase tracking-[0.1em] text-white/60";

export function NextStop() {
  const copy = useCopy();
  const { data: general, failed } = useGeneral();

  return (
    <section id="mailing-list" className="scroll-mt-20 border-b border-white/10 bg-black px-5 py-16 sm:px-6 md:py-20">
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="lg:min-h-[28rem]">
          <h2 className="font-['Bebas_Neue'] text-6xl leading-none tracking-wider md:text-7xl">
            Where Are We <span className="text-red-600">Next?</span>
          </h2>
          <div className="mt-5 h-0.5 w-16 bg-red-600" />
          {general && isEventUpcoming(general, new Date()) ? <EventDetails general={general} /> : (general || failed) && (
            <p className="mt-8 max-w-md text-lg leading-8 text-white/75">{copy("noEvent")}</p>
          )}
        </div>
        {!general?.pauseSignups && <SignupForm />}
      </div>
    </section>
  );
}

function EventDetails({ general }: { general: NonNullable<ReturnType<typeof useGeneral>["data"]> }) {
  const labels = eventLabels(general);
  return (
    <>
      <p className="mt-8 font-['Bebas_Neue'] text-4xl leading-none tracking-wide md:text-5xl">{general.eventName}</p>
      <dl className="mt-6 space-y-5 text-lg">
        <div><dt className={term}>Date</dt><dd className="mt-1"><time dateTime={newYorkTime(general.eventDate, general.eventStart).toISOString()}>{labels.date}</time></dd></div>
        <div><dt className={term}>Time</dt><dd className="mt-1">{labels.time}</dd></div>
        <div>
          <dt className={term}>Address</dt>
          <dd className="mt-1">
            <address className="not-italic">{general.eventStreet}<br />{general.eventCity}</address>
            <a href={labels.mapUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-base text-red-500 underline underline-offset-4 transition-colors hover:text-red-400">Get directions</a>
          </dd>
        </div>
      </dl>
    </>
  );
}
