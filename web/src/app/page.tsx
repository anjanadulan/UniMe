import type { Metadata } from "next";
import Link from "next/link";
import GsapMotion from "@/components/GsapMotion";
import Navbar from "@/components/Navbar";
import Brand from "@/components/Brand";
import HeroVisual from "@/components/HeroVisual";
import FooterDirectory from "@/components/FooterDirectory";
import ShareButton from "@/components/ShareButton";
import CornerBot from "@/components/CornerBot";
import { SITE_URL } from "@/lib/seo";

const SURVEY_URL = "https://forms.gle/uFRiuPY5a9wJiV566";
const WHATSAPP_URL = "https://whatsapp.com/channel/0029Vb9lcpwEKyZLkdhN9J3R";

export const metadata: Metadata = {
  title: "UniMe — Sri Lanka Student Platform, AI & IT Support",
  description:
    "Early-access platform for Sri Lankan university students: compare local electronics prices, use UniMe AI for study help, and join verified campus chat.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "UniMe — Sri Lanka Student Platform, AI & IT Support",
    description:
      "Early-access platform for Sri Lankan university students: compare local electronics prices, use UniMe AI for study help, and join verified campus chat.",
    url: "/",
    siteName: "UniMe",
    type: "website",
    locale: "en_LK",
    images: [
      {
        url: "/share.png",
        width: 1200,
        height: 630,
        alt: "UniMe — Student platform for university life in Sri Lanka",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "UniMe — Sri Lanka Student Platform, AI & IT Support",
    description:
      "Early-access platform for Sri Lankan university students: compare local electronics prices, use UniMe AI for study help, and join verified campus chat.",
    images: ["/share.png"],
  },
};

const itServices = [
  { id: "coding", num: "01", name: "Coding support", detail: "Debugging help and explanations so you understand your code." },
  { id: "web-apps", num: "02", name: "Website and app development", detail: "Help building, improving or fixing a website or app." },
  { id: "iot", num: "03", name: "IoT and electronics support", detail: "Help with circuits, hardware assembly and project troubleshooting." },
  { id: "computer-setup", num: "04", name: "Computer setup", detail: "Software installation and configuration for your computer." },
  { id: "it-tutoring", num: "05", name: "IT assignment tutoring", detail: "Explanations, guidance and feedback to help you learn." },
  { id: "tech-marketplace", num: "06", name: "Tech marketplace", detail: "Buy and sell computers, accessories, components and project kits." },
];

const faqItems = [
  {
    question: "What is UniMe and which Sri Lankan universities can participate?",
    answer:
      "UniMe is a pre-launch student platform built for university communities in Sri Lanka. Students from any state or private university or higher-education institute can vote in the 3-minute survey to choose which services launch first.",
  },
  {
    question: "How is UniMe different from general classifieds or campus Facebook groups?",
    answer:
      "General classifieds serve the wider public without campus context. UniMe starts with moderated student listings, private inquiries, and practical peer IT services tailored to coursework, hardware projects, and study gear.",
  },
  {
    question: "How do coding support and IT assignment tutoring protect academic integrity?",
    answer:
      "Both offers focus on debugging walkthroughs, concept explanations, architecture guidance, and constructive feedback so students understand and complete their own work rather than outsourcing assignments.",
  },
  {
    question: "How will pilot listings and student inquiries stay safe?",
    answer:
      "The initial campus pilot prioritizes moderation tools, private in-platform inquiries, and clear listing checks before expanding into later-stage boarding and student rentals.",
  },
];

const homeSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: "UniMe",
      url: `${SITE_URL}/`,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web",
      description:
        "Early-access campus platform for Sri Lankan university students featuring local electronics price comparison, UniMe AI study support, and verified campus chat.",
      provider: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
    {
      "@type": "ItemList",
      "@id": `${SITE_URL}/#proposed-services`,
      name: "Proposed UniMe Campus Services",
      itemListElement: itServices.map((service, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "Service",
          name: service.name,
          description: service.detail,
          areaServed: "Sri Lanka",
          url: `${SITE_URL}/#${service.id}`,
        },
      })),
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq-schema`,
      mainEntity: faqItems.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeSchema) }}
      />
      <GsapMotion />
      <Navbar surveyUrl={SURVEY_URL} />

      <main id="top">
        <section className="hero hero--statement" aria-labelledby="hero-h">
          <div className="wrap"><div className="hero-text hero__in">
            <div className="hero-top">
              <div className="hero-copy-block">
                <h1 id="hero-h">
                  <span className="line-mask"><span className="line-inner">A platform for</span></span>{" "}
                  <span className="line-mask"><span className="line-inner">university life.</span></span>
                </h1>
                <p className="hero__lead">Compare Sri Lankan electronics &amp; PC prices, get coding and coursework help with UniMe AI, and connect with verified students across Sri Lanka.</p>
                <div className="btn-row">
                  <Link className="btn btn--primary" href="/marketplace">Explore Tech Marketplace</Link>
                  <Link className="btn btn--secondary" href="/login">Sign in with Google</Link>
                </div>
                <p className="development-note">Early access is open · Sign in free with university Google email or verify with your Student ID · Also live: <Link href="/ai">UniMe AI</Link> &amp; <Link href="/chat">Campus Chat</Link>.</p>
              </div>
              <HeroVisual />
            </div>
            <dl className="hero__facts">
              <div><dt>Tech Marketplace</dt><dd>8 SL stores tracked</dd></div>
              <div><dt>Student tools</dt><dd>UniMe AI &amp; Chat</dd></div>
              <div><dt>Platform status</dt><dd>Early access live</dd></div>
              <div><dt>Universities</dt><dd>All SL campuses</dd></div>
            </dl>
          </div></div>
        </section>

        <section className="section" id="launch-plan" aria-labelledby="plan-h">
          <div className="wrap">
            <h2 className="plan-heading" id="plan-h">What UniMe will offer.</h2>
            <p className="plan-intro">Which of these would actually help you this semester? Choose what matters most to shape the first release.</p>
            <dl className="rows category-rows">
              {itServices.map((service) => (
                <div className="category-row" id={service.id} tabIndex={-1} key={service.id}>
                  <dt>
                    <span className="category-index" aria-hidden="true">{service.num}</span>
                    <span>{service.name}</span>
                  </dt>
                  <dd>
                    <span>{service.detail}</span>
                    {service.id === "tech-marketplace" ? (
                      <Link className="category-vote" href="/marketplace">
                        Open <span aria-hidden="true">→</span>
                      </Link>
                    ) : (
                      <a
                        className="category-vote"
                        href={SURVEY_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Vote for ${service.name}`}
                      >
                        Vote <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="btn-row">
              <a className="btn btn--primary" href={SURVEY_URL} target="_blank" rel="noopener noreferrer">Pick your priority service</a>
              <a className="btn btn--secondary" href="#status">Read development status</a>
            </div>
          </div>
        </section>

        <section className="section faq-section" id="faq" aria-labelledby="faq-h">
          <div className="wrap">
            <h2 className="faq-heading" id="faq-h">Questions &amp; pilot scope.</h2>
            <p className="faq-intro">Clear answers on who UniMe serves, how peer support stays ethical, and what the first Sri Lankan campus release covers.</p>
            <dl className="faq-grid">
              {faqItems.map((item) => (
                <div className="faq-card" key={item.question}>
                  <dt>{item.question}</dt>
                  <dd>{item.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="footer closing footer--statement" id="status" aria-labelledby="status-h">
        <div className="status-band">
          <div className="wrap">
            <div className="closing__cta close--type">
              <div className="section-head">
                <h2 id="status-h">Early-access campus pilot</h2>
                <p>Tech Marketplace price tracking, UniMe AI, Student ID verification, and Campus Chat are live now. Student-to-student P2P listings, peer IT services, and boarding follow next.</p>
              </div>
              <div className="status-questions">
                <div><h3>How do I sign in &amp; get verified?</h3><p>Sign in with your Google account in seconds. Official Sri Lankan university emails verify automatically, or submit your Student ID in settings.</p></div>
                <div><h3>What comes next?</h3><p>Verified student P2P buying &amp; selling (v1.1), peer IT services, and campus boarding.</p></div>
              </div>
              <div className="closing__action">
                <div className="closing__buttons btn-row">
                  <Link className="btn btn--primary" href="/login">Sign in to UniMe</Link>
                  <Link className="btn btn--secondary" href="/marketplace">Browse Marketplace</Link>
                  <a className="btn btn--secondary" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp channel ↗</a>
                  <ShareButton siteUrl={SITE_URL} />
                </div>
                <p className="closing__note">Open to students across all state and private universities in Sri Lanka · <a href={SURVEY_URL} target="_blank" rel="noopener noreferrer">Vote on next features (~3 min) ↗</a></p>
              </div>
            </div>
          </div>
        </div>

        <div className="footer-band">
          <div className="wrap">
            <div className="closing__links">
              <div className="footer-directory">
                <div className="footer-brand">
                  <a className="nav__logo" href="#top" aria-label="UniMe, back to top"><Brand /></a>
                  <p>A platform for university life in Sri Lanka.</p>
                  <span className="footer-status"><i aria-hidden="true" />Campus pilot · In development</span>
                </div>

                <FooterDirectory surveyUrl={SURVEY_URL} whatsappUrl={WHATSAPP_URL} />
              </div>

              <div className="footer__legal">
                <span>© 2026 UniMe</span>
                <div className="footer__legal-right">
                  <span>Pre-launch pilot · Sri Lanka</span>
                  <a href={SURVEY_URL} target="_blank" rel="noopener noreferrer">Take the survey ↗</a>
                </div>
              </div>
            </div>
          </div>
          <div className="footer-wordmark" aria-hidden="true">
            <span className="footer-wordmark__text">UniMe</span>
          </div>
        </div>
      </footer>

      <CornerBot surveyUrl={SURVEY_URL} whatsappUrl={WHATSAPP_URL} siteUrl={SITE_URL} />
    </>
  );
}
