import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router";
import { NextStop } from "../components/NextStop";
import { Rich } from "../components/Rich";
import { instagramUrl } from "../../lib/content";
import { useContact, useCopy } from "../../lib/useContent";
import homeMontage from "../../assets/home-montage.mp4";
import homeMontagePoster from "../../assets/home-montage-poster.webp";
import lucaLogo from "../../assets/luca-logo.webp";

export function Home() {
  const copy = useCopy();
  const contact = useContact();
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative flex min-h-[620px] items-center overflow-hidden border-b border-white/10 md:min-h-[650px]">
        {/* Video Background */}
        <div className="absolute inset-0 bg-black">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.5 }}
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url(${homeMontagePoster})`,
            }}
          />
          {!prefersReducedMotion && (
            <video
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              poster={homeMontagePoster}
              aria-hidden="true"
              tabIndex={-1}
              className="absolute inset-0 h-full w-full object-cover"
            >
              <source src={homeMontage} type="video/mp4" />
            </video>
          )}
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.94)_0%,rgba(0,0,0,0.76)_48%,rgba(0,0,0,0.32)_100%),linear-gradient(180deg,transparent_65%,#000_100%)]" />
        </div>

        {/* Hero Content */}
        <div className="relative z-10 mx-auto w-full max-w-[1400px] px-5 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="flex max-w-3xl flex-col items-start"
          >
            <p className="mb-4 font-['Oswald'] text-xs uppercase tracking-[0.32em] text-red-500">
              The Company
            </p>
            <p className="font-['Bebas_Neue'] text-8xl leading-[0.82] tracking-wider sm:text-9xl md:text-[9.5rem]">
              <span className="text-white">TAKE</span>
              <span className="text-red-600"> 2</span>
            </p>
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.8, duration: 0.6 }}
              className="mt-6 h-0.5 w-24 origin-left bg-red-600"
            />
            <h1 className="mt-5 font-['Oswald'] text-base font-normal uppercase leading-6 tracking-[0.14em] text-white sm:text-lg">
              {copy("homeHeadline")}
            </h1>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2, duration: 0.8 }}
            className="mt-7 max-w-xl text-lg leading-7 text-white/65"
          >
            {copy("homeIntro")}
          </motion.p>
          <p className="mt-3 max-w-xl font-['Oswald'] text-xs uppercase tracking-[0.2em] text-white/50">
            {copy("homeArea")}
          </p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.5, duration: 0.6 }}
            className="mt-8"
          >
            <Link
              to="/build-schedule/"
              className="inline-block h-12 border border-red-600 bg-red-600 px-8 pt-3 font-['Oswald'] text-sm uppercase tracking-[0.16em] text-white transition-colors duration-300 hover:bg-red-700"
            >
              Build Your Experience
            </Link>
          </motion.div>
        </div>

      </section>

      <NextStop />

      {/* About Section */}
      <section className="relative overflow-hidden bg-black px-5 py-16 sm:px-6 md:py-20">
        <div className="absolute inset-0 opacity-5">
          <div className="absolute -right-20 top-20 h-96 w-96 rounded-full bg-red-600 blur-[120px]" />
        </div>

        <div className="relative z-10 mx-auto grid max-w-[1400px] gap-8 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="lg:pt-2"
          >
            <h2 className="font-['Bebas_Neue'] text-6xl leading-none tracking-wider md:text-7xl">
              <span className="text-white">About</span>{" "}
              <span className="text-red-600">Us</span>
            </h2>
            <div className="mt-5 h-0.5 w-16 bg-red-600" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="lg:pl-12"
          >
            <div className="mb-8">
              <h3 className="mb-3 font-['Oswald'] text-xl uppercase tracking-[0.1em] text-white">
                <span className="text-red-600">Who</span> We Are
              </h3>
              <div className="space-y-4"><Rich text={copy("homeWho")} className="max-w-4xl text-base leading-8 text-white/75 md:text-lg" /></div>
            </div>

            <div className="mb-8 border-t border-white/10 pt-8">
              <h3 className="mb-3 font-['Oswald'] text-xl uppercase tracking-[0.1em] text-white">
                <span className="text-red-600">Why</span> We&apos;re Different
              </h3>
              <div className="space-y-4"><Rich text={copy("homeWhy")} className="max-w-4xl text-base leading-8 text-white/75 md:text-lg" /></div>
            </div>

            <div className="border-t border-white/10 pt-8">
              <h3 className="mb-3 font-['Oswald'] text-xl uppercase tracking-[0.1em] text-white">
                <span className="text-red-600">What</span> We Offer
              </h3>
              <div className="space-y-4"><Rich text={copy("homeWhat")} className="max-w-4xl text-base leading-8 text-white/75 md:text-lg" /></div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* CTA Section */}
      <section id="contact" className="relative overflow-hidden bg-black px-5 py-14 sm:px-6 md:py-16">
        <div className="absolute inset-0">
          <motion.div
            animate={{
              scale: [1, 1.2, 1],
              rotate: [0, 5, 0],
            }}
            transition={{
              duration: 20,
              repeat: Infinity,
              ease: "linear",
            }}
            className="absolute -right-1/4 -top-full h-[700px] w-[700px] rounded-full bg-red-600/[0.08] blur-[120px]"
          />
        </div>

        <div className="relative z-10 mx-auto max-w-[1400px]">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="flex flex-col gap-7 border-y border-white/10 py-9 sm:flex-row sm:items-center sm:justify-between md:py-10"
          >
            <h2 className="font-['Bebas_Neue'] text-5xl leading-none tracking-wider text-white md:text-6xl">
              Contact <span className="text-red-600">Us</span>
            </h2>
            <div className="flex flex-col gap-2 font-['Oswald'] text-sm uppercase tracking-[0.1em] text-white/80 sm:items-end">
              <a
                href={`mailto:${contact.email}`}
                className="transition-colors duration-300 hover:text-red-500"
              >
                {contact.email}
              </a>
              {contact.phones && <p>{contact.phones}</p>}
              {contact.instagram && <a
                href={instagramUrl(contact.instagram)}
                target="_blank"
                rel="noreferrer"
                className="transition-colors duration-300 hover:text-red-500"
              >
                {contact.instagram}
              </a>}
              {(contact.youtube || contact.tiktok) && <p className="-mx-2 mt-1 flex gap-1">
                {contact.youtube && <SocialLogo href={`https://www.youtube.com/${contact.youtube}`} name="YouTube" path={YOUTUBE} />}
                {contact.tiktok && <SocialLogo href={`https://www.tiktok.com/${contact.tiktok}`} name="TikTok" path={TIKTOK} />}
              </p>}
            </div>
          </motion.div>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-black px-5 py-6 sm:px-6">
        <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-3 text-[13px] text-white/45 sm:flex-row">
          <p>© 2026 Take 2. All rights reserved.</p>
          <p className="flex items-center gap-2">
            Designed with ♥ by
            <a
              href="https://www.lucawebdesigns.com"
              className="opacity-50 transition-opacity duration-300 hover:opacity-100"
            >
              <img src={lucaLogo} alt="Luca Web Designs" width={62} height={26} className="h-[26px] w-auto" />
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}

const YOUTUBE = "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z";
const TIKTOK = "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z";

function SocialLogo({ href, name, path }: { href: string; name: string; path: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" aria-label={`Take 2 on ${name}`} className="p-2 transition-colors duration-300 hover:text-red-500">
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-6 w-6"><path d={path} /></svg>
    </a>
  );
}
