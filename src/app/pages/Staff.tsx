import { memo, type CSSProperties } from "react";
import { motion } from "motion/react";
import { Instagram } from "lucide-react";
import { ImageWithFallback } from "../components/figma/ImageWithFallback";
import { Rich } from "../components/Rich";
import { instagramUrl, staffIn, type StaffMember } from "../../lib/content";
import { useCopy, useStaff } from "../../lib/useContent";

const IN_VIEW: { once: true; margin: string } = {
  once: true,
  margin: "-100px",
};

const WILL_CHANGE_OPACITY: CSSProperties = { willChange: "opacity" };
const WILL_CHANGE_TRANSFORM: CSSProperties = {
  willChange: "transform, opacity",
};

const HERO_BACKGROUND_STYLE: CSSProperties = {
  backgroundImage:
    "url('https://images.unsplash.com/photo-1690267286998-bae912638f40?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxkYW5jZSUyMGluc3RydWN0b3IlMjB0ZWFjaGluZyUyMG1vdmVtZW50fGVufDF8fHx8MTc3MzM0Mjc4MHww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral')",
  backgroundSize: "cover",
  backgroundPosition: "center",
};

function Headshot({ person }: { person: StaffMember }) {
  if (!person.photo) {
    return <div aria-hidden="true" className="grid h-full w-full place-items-center bg-zinc-900 font-['Bebas_Neue'] text-8xl text-white/25">{person.name.slice(0, 1)}</div>;
  }
  return <ImageWithFallback src={person.photo} alt={person.name} className="w-full h-full object-cover" />;
}

type FounderCardProps = {
  founder: StaffMember;
  index: number;
};

const FounderCard = memo(function FounderCard({
  founder,
  index,
}: FounderCardProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 50 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={IN_VIEW}
      transition={{ delay: index * 0.1, duration: 0.6 }}
      className="[content-visibility:auto] [contain-intrinsic-size:1px_1200px] ff-contain-layout"
    >
      <div className="relative group">
        <motion.div
          whileHover={{ scale: 1.02 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden transform-gpu"
          style={WILL_CHANGE_TRANSFORM}
        >
          <div className="aspect-[3/4] relative">
            <Headshot person={founder} />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-60" />

            <motion.div
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 + index * 0.1, duration: 0.6 }}
              className="absolute top-0 right-0 w-2 h-full bg-red-600 origin-top transform-gpu"
              style={WILL_CHANGE_TRANSFORM}
            />

            {founder.instagram && <a
              href={instagramUrl(founder.instagram)}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-4 right-4 flex items-center gap-2 bg-black/60 backdrop-blur-sm border border-white/20 px-3 py-2 text-white/90 text-sm font-['Oswald'] tracking-wide hover:bg-red-600 hover:border-red-600 transition-colors duration-300 ff-disable-backdrop ff-opaque-chip"
            >
              <Instagram className="w-4 h-4" />
              {founder.instagram}
            </a>}
          </div>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ delay: 0.2, duration: 0.6 }}
        style={WILL_CHANGE_TRANSFORM}
        className="mt-6"
      >
        <h2 className="font-['Bebas_Neue'] text-5xl tracking-wider text-white mb-2">
          {founder.name}
        </h2>
        <p className="font-['Oswald'] text-red-600 text-xl tracking-wide uppercase mb-6">
          {founder.title}
        </p>
        <div className="h-0.5 w-24 bg-red-600 mb-6" />

        <div className="space-y-4"><Rich text={founder.bio} className="text-white/80 text-lg leading-relaxed" /></div>
      </motion.div>
    </motion.article>
  );
});

FounderCard.displayName = "FounderCard";

type TeamMemberCardProps = {
  member: StaffMember;
  index: number;
};

const TeamMemberCard = memo(function TeamMemberCard({
  member,
  index,
}: TeamMemberCardProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={IN_VIEW}
      transition={{ delay: index * 0.1, duration: 0.6 }}
      className="[content-visibility:auto] [contain-intrinsic-size:1px_700px] ff-contain-layout grid gap-8 md:grid-cols-[320px_1fr] md:items-center"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ delay: 0.2, duration: 0.6 }}
        style={WILL_CHANGE_TRANSFORM}
        className="order-2 md:order-2"
      >
        <h3 className="font-['Bebas_Neue'] text-4xl tracking-wider text-white mb-1">
          {member.name}
        </h3>
        <p className="font-['Oswald'] text-red-600 text-sm tracking-wide uppercase mb-4">
          {member.title}
        </p>
        <div className="h-0.5 w-16 bg-red-600 mb-4" />

        <div className="space-y-3"><Rich text={member.bio} className="text-white/70 text-sm leading-relaxed" /></div>
      </motion.div>

      <div className="relative group order-1 md:order-1">
        <motion.div
          whileHover={{ scale: 1.02 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden transform-gpu"
          style={WILL_CHANGE_TRANSFORM}
        >
          <div className="aspect-[3/4] relative">
            <Headshot person={member} />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-60" />

            <motion.div
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 + index * 0.1, duration: 0.6 }}
              className="absolute top-0 right-0 w-2 h-full bg-red-600 origin-top transform-gpu"
              style={WILL_CHANGE_TRANSFORM}
            />

            {member.instagram && (
              <a
                href={instagramUrl(member.instagram)}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute bottom-3 right-3 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm border border-white/20 px-2.5 py-1.5 text-white/90 text-xs font-['Oswald'] tracking-wide hover:bg-red-600 hover:border-red-600 transition-colors duration-300 ff-disable-backdrop ff-opaque-chip"
              >
                <Instagram className="w-3.5 h-3.5" />
                {member.instagram}
              </a>
            )}
          </div>
        </motion.div>
      </div>
    </motion.article>
  );
});

TeamMemberCard.displayName = "TeamMemberCard";

function AssistantCard({ assistant, index }: { assistant: StaffMember; index: number }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: (index % 5) * 0.08, duration: 0.5 }}
      className="flex w-[calc(50%-0.5rem)] flex-col border border-white/15 bg-[#0a0a0a] sm:w-52"
    >
      <div className="relative aspect-[3/4] overflow-hidden">
        <Headshot person={assistant} />
        <div className="absolute right-0 top-0 h-full w-1 bg-red-600" />
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="break-words font-['Bebas_Neue'] text-2xl leading-none tracking-wider text-white">{assistant.name}</h3>
        <div className="mt-2"><Rich text={assistant.bio} className="break-words text-sm leading-relaxed text-white/75" /></div>
        {assistant.instagram && (
          <a
            href={instagramUrl(assistant.instagram)}
            target="_blank"
            rel="noopener noreferrer"
            className="-mb-2 mt-auto flex min-h-11 items-center gap-1.5 pt-1 font-['Oswald'] text-sm tracking-wide text-white/90 transition-colors hover:text-red-500"
          >
            <Instagram className="h-4 w-4 shrink-0" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{assistant.instagram}</span>
          </a>
        )}
      </div>
    </motion.li>
  );
}

export function Staff() {
  const copy = useCopy();
  const { data: staff, failed, retry } = useStaff();
  const founders = staffIn(staff ?? [], "founders");
  const team = staffIn(staff ?? [], "team");
  const assistants = staffIn(staff ?? [], "assistants");

  return (
    <div className="min-h-screen bg-black">
      {/* Hero Section */}
      <section className="relative py-12 md:py-16 px-6 overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-b from-red-950/20 to-black" />
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.05 }}
            transition={{ duration: 1.5 }}
            className="absolute inset-0 transform-gpu"
            style={{ ...HERO_BACKGROUND_STYLE, ...WILL_CHANGE_OPACITY }}
          />
        </div>

        <div className="max-w-6xl mx-auto relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center"
          >
            <h1 className="font-['Bebas_Neue'] text-5xl md:text-6xl tracking-wider mb-4">
              <span className="text-white">Meet Our</span>{" "}
              <span className="text-red-600">Team</span>
            </h1>
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="h-1 w-32 bg-red-600 mx-auto mb-4 transform-gpu"
              style={WILL_CHANGE_TRANSFORM}
            />
            <p className="text-base text-white/80 max-w-3xl mx-auto">
              {copy("staffIntro")}
            </p>
          </motion.div>
        </div>
      </section>

      {!staff && (
        <p role="status" className="min-h-[60vh] px-6 py-20 text-center text-white/75">
          {failed ? <>The team didn&apos;t load. <button type="button" onClick={retry} className="text-red-400 underline underline-offset-4">Try again</button></> : "Loading the team..."}
        </p>
      )}

      {/* Founders Grid */}
      {founders.length > 0 && <section className="py-10 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12">
            {founders.map((founder, index) => (
              <FounderCard key={founder.id} founder={founder} index={index} />
            ))}
          </div>
        </div>
      </section>}

      {/* Team Grid */}
      {team.length > 0 && (
        <section className="py-10 px-6 border-t border-white/10">
          <div className="max-w-7xl mx-auto space-y-16">
            {team.map((member, index) => (
              <TeamMemberCard key={member.id} member={member} index={index} />
            ))}
          </div>
        </section>
      )}

      {assistants.length > 0 && (
        <section className="py-12 px-6 border-t border-white/10">
          <div className="max-w-7xl mx-auto">
            <h2 className="mb-8 text-center font-['Bebas_Neue'] text-4xl tracking-wider text-white">Assistants</h2>
            <ul className="flex flex-wrap justify-center gap-4 sm:gap-6">
              {assistants.map((assistant, index) => <AssistantCard key={assistant.id} assistant={assistant} index={index} />)}
            </ul>
          </div>
        </section>
      )}

      {/* CTA Section */}
      <section className="py-24 px-6 bg-gradient-to-b from-black to-red-950/20">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <p className="font-['Oswald'] text-red-600 text-lg tracking-widest uppercase">
              {copy("staffNote")}
            </p>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
