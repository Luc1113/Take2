import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router";
import { NextStop } from "../components/NextStop";
import homeMontage from "../../assets/home-montage.mp4";
import homeMontagePoster from "../../assets/home-montage-poster.webp";

export function Home() {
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
              Custom Dance Intensives, Brought to Your Studio
            </h1>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2, duration: 0.8 }}
            className="mt-7 max-w-xl text-lg leading-7 text-white/65"
          >
Where Dance Meets the Mind. A Personalized Intensive Designed to Move You Forward.
          </motion.p>
          <p className="mt-3 max-w-xl font-['Oswald'] text-xs uppercase tracking-[0.2em] text-white/50">
            Traveling to dance studios across the Northeast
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
              <p className="max-w-4xl text-base leading-8 text-white/75 md:text-lg">
                A New York based dance training program built by professional
                dancers and choreographers who believe training should extend
                beyond the studio. Through our in-house intensive format, we
                bring high level training and artistry directly to your
                dancers. Rather than following a one size fits all curriculum,
                our intensives are designed to be customizable to the needs of
                each studio and dancer.
              </p>
            </div>

            <div className="mb-8 border-t border-white/10 pt-8">
              <h3 className="mb-3 font-['Oswald'] text-xl uppercase tracking-[0.1em] text-white">
                <span className="text-red-600">Why</span> We&apos;re Different
              </h3>
              <p className="max-w-4xl text-base leading-8 text-white/75 md:text-lg">
                Dance training is more than the physical act of learning
                movement. The way a dancer thinks, processes challenges,
                handles pressure, and responds to failure directly impacts how
                they perform and grow. Take 2 places mental health and the
                psychology of dance at the center of our training philosophy.
                We challenge dancers to step outside of their comfort zones and
                give them the tools to navigate that discomfort in a healthy
                manner. Led by active industry professionals, Take 2 combines
                real world experience with intentional education to equip the
                next generation. Our goal isn&apos;t to simply create better
                dancers. It&apos;s to help develop resilient and adaptable
                artists who can carry what they learn into every area of their
                lives.
              </p>
            </div>

            <div className="border-t border-white/10 pt-8">
              <h3 className="mb-3 font-['Oswald'] text-xl uppercase tracking-[0.1em] text-white">
                <span className="text-red-600">What</span> We Offer
              </h3>
              <p className="mb-4 max-w-4xl text-base leading-8 text-white/75 md:text-lg">
                We bring the intensive to you.
              </p>
              <p className="max-w-4xl text-base leading-8 text-white/75 md:text-lg">
                Take 2 travels directly to your studio or chosen location with
                a team of professionally vetted dancers, choreographers, and
                educators who are actively training and working within the
                dance industry. We provide the infrastructure needed to create
                an immersive training experience, including professional media
                and lighting equipment to enhance and capture every moment.
                From a one day workshop to a fully customized multi-day
                experience, you choose what your dancers need. You build the
                intensive. We bring it to life.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative overflow-hidden bg-black px-5 py-14 sm:px-6 md:py-16">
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
                href="mailto:connect@take2company.com"
                className="transition-colors duration-300 hover:text-red-500"
              >
                connect@take2company.com
              </a>
              <p>(631)-702-5234&nbsp; |&nbsp; (516)-273-2685</p>
              <a
                href="https://instagram.com/take2company"
                target="_blank"
                rel="noreferrer"
                className="transition-colors duration-300 hover:text-red-500"
              >
                @take2company
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-black px-5 py-5 text-center">
        <p className="text-[11px] text-white/30">
          © 2026 TAKE 2. ALL RIGHTS RESERVED.
        </p>
        <p className="mt-1 text-[11px] text-white/20">
          Designed with ♥ by{" "}
          <a
            href="https://www.lucawebdesigns.com"
            className="transition-colors duration-300 hover:text-red-500"
          >
            Luca
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
