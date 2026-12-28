// The wording visitors can see and admins can edit. The text here is only used until the
// database answers, or if an admin leaves a field blank.
export const COPY = {
  homeHeadline: { page: "Home", label: "Headline", long: false, text: "Custom Dance Intensives, Brought to Your Studio" },
  homeIntro: { page: "Home", label: "Intro under the headline", long: true, text: "Where Dance Meets the Mind. A Personalized Intensive Designed to Move You Forward." },
  homeArea: { page: "Home", label: "Where you travel", long: false, text: "Traveling to dance studios across the Northeast" },
  homeWho: { page: "Home", label: "Who We Are", long: true, text: "A New York based dance training program built by professional dancers and choreographers who believe training should extend beyond the studio. Through our in-house intensive format, we bring high level training and artistry directly to your dancers. Rather than following a one size fits all curriculum, our intensives are designed to be customizable to the needs of each studio and dancer." },
  homeWhy: { page: "Home", label: "Why We're Different", long: true, text: "Dance training is more than the physical act of learning movement. The way a dancer thinks, processes challenges, handles pressure, and responds to failure directly impacts how they perform and grow. Take 2 places mental health and the psychology of dance at the center of our training philosophy. We challenge dancers to step outside of their comfort zones and give them the tools to navigate that discomfort in a healthy manner. Led by active industry professionals, Take 2 combines real world experience with intentional education to equip the next generation. Our goal isn't to simply create better dancers. It's to help develop resilient and adaptable artists who can carry what they learn into every area of their lives." },
  homeWhat: { page: "Home", label: "What We Offer", long: true, text: "We bring the intensive to you.\n\nTake 2 travels directly to your studio or chosen location with a team of professionally vetted dancers, choreographers, and educators who are actively training and working within the dance industry. We provide the infrastructure needed to create an immersive training experience, including professional media and lighting equipment to enhance and capture every moment. From a one day workshop to a fully customized multi-day experience, you choose what your dancers need. You build the intensive. We bring it to life." },
  listIntro: { page: "Home", label: "Mailing list intro", long: false, text: "Hear about workshops and intensives first." },
  noEvent: { page: "Home", label: "Shown when there's no upcoming event", long: true, text: "Next stop coming soon. Join the list and you'll hear about it first." },
  staffIntro: { page: "Staff", label: "Intro", long: true, text: "Learn from industry professionals who are passionate about sharing their expertise and helping you achieve your dance goals." },
  staffNote: { page: "Staff", label: "Note at the bottom", long: false, text: "More Team Members Coming Soon" },
  dropboxIntro: { page: "Media", label: "Intro under Find Your Media", long: false, text: "Were you at one of our events? Search by title or date to view all the media from your experience." },
  mediaNote: { page: "Media", label: "Line above the button at the bottom", long: false, text: "Bring the Take 2 experience to your dancers." },
  coursesIntro: { page: "Build Your Experience", label: "Intro", long: true, text: "Explore the Take 2 curriculum, find classes for your level, and shape a focused week of training that is entirely your own." },
  coursesNote: { page: "Build Your Experience", label: "Note under the schedule", long: true, text: "All times, levels, and details here are just a starting point — we'd love to chat and shape them together with you." },
} as const;

export type CopyKey = keyof typeof COPY;
export type CopyText = Partial<Record<CopyKey, string>>;
export const COPY_KEYS = Object.keys(COPY) as CopyKey[];
export const copyOr = (saved: CopyText | null, key: CopyKey) => saved?.[key]?.trim() || COPY[key].text;
