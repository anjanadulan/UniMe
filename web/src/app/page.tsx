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
  title: "UniMe | University Student Platform in Sri Lanka",
  description:
    "Compare local tech prices, use UniMe AI for study help and join verified campus chat. UniMe is in early access for Sri Lankan university students.",
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  openGraph: {
    title: "UniMe | University Student Platform in Sri Lanka",
    description:
      "Compare local tech prices, use UniMe AI for study help and join verified campus chat. UniMe is in early access for Sri Lankan university students.",
    url: `${SITE_URL}/`,
    siteName: "UniMe",
    type: "website",
    locale: "en_LK",
    images: [
      {
        url: "/share.png",
        width: 1200,
        height: 630,
        alt: "UniMe — University student platform in Sri Lanka",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "UniMe | University Student Platform in Sri Lanka",
    description:
      "Compare local tech prices, use UniMe AI for study help and join verified campus chat. UniMe is in early access for Sri Lankan university students.",
    images: ["/share.png"],
  },
};

const itServices = [
  { id: "coding", num: "01", name: "Coding support", detail: "Planned peer debugging help and explanations so you understand your code." },
  { id: "web-apps", num: "02", name: "Website and app development", detail: "Planned student help for building, improving or fixing a website or app." },
  { id: "iot", num: "03", name: "IoT and electronics support", detail: "Planned guidance on circuits, hardware assembly and project troubleshooting." },
  { id: "computer-setup", num: "04", name: "Computer setup", detail: "Planned software installation and configuration help for student laptops." },
  { id: "it-tutoring", num: "05", name: "IT assignment tutoring", detail: "Planned explanations, guidance and feedback to help you learn." },
  { id: "tech-marketplace", num: "06", name: "Tech price comparison", detail: "Compare prices from Sri Lankan stores for electronics, computer accessories and project gear." },
];

const faqItems = [
  {
    question: "What is UniMe and which Sri Lankan universities can participate?",
    answer:
      "UniMe is in early access for university students in Sri Lanka. Anyone can browse and compare tech prices. Sign in to access UniMe AI and campus chat. Campus Buy & Sell is planned.",
  },
  {
    question: "How is UniMe different from general classifieds or campus Facebook groups?",
    answer:
      "General classifieds serve the wider public without campus context. UniMe offers public Sri Lankan tech price comparison now, signed-in AI study help and verified campus chat, and a planned verified Campus Buy & Sell release.",
  },
  {
    question: "How do UniMe AI and planned IT tutoring protect academic integrity?",
    answer:
      "Both focus on debugging walkthroughs, concept explanations, architecture guidance, and constructive feedback so students understand and complete their own work rather than outsourcing assignments.",
  },
  {
    question: "How will Campus Buy & Sell and student accounts stay safe?",
    answer:
      "Campus chat and the planned Campus Buy & Sell release verify student status via university email or Student ID checks, pairing moderation tools with private member contact before expanding into boarding and rentals.",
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
        "UniMe is an early-access platform for Sri Lankan university students. Compare prices from local tech stores and sign in for UniMe AI study help and verified campus chat.",
      provider: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
    {
      "@type": "ItemList",
      "@id": `${SITE_URL}/#proposed-services`,
      name: "UniMe Live Features and Planned Campus Services",
      itemListElement: itServices.map((service, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "Service",
          name: service.name,
          description: service.detail,
          areaServed: "Sri Lanka",
          url:
            service.id === "tech-marketplace"
              ? `${SITE_URL}/marketplace`
              : `${SITE_URL}/#${service.id}`,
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
                  <span className="line-mask"><span className="line-inner">A platform for university</span></span>{" "}
                  <span className="line-mask"><span className="line-inner">students in Sri Lanka</span></span>
                </h1>
                <p className="hero__lead">Compare electronics, computer accessories and project gear from Sri Lankan stores. Sign in to use UniMe AI for study help and join verified campus chat. Campus Buy &amp; Sell is planned.</p>
                <div className="btn-row">
                  <Link className="btn btn--primary" href="/marketplace">Explore Tech Marketplace</Link>
                  <Link className="btn btn--secondary" href="/login">Sign in with Google</Link>
                </div>
                <p className="development-note">Early access is live · Browse tech prices publicly, or sign in for <Link href="/student-tools">UniMe AI &amp; verified campus chat</Link> (<Link href="/ai">AI</Link> · <Link href="/chat">Chat</Link>).</p>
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
                <h2 id="status-h">Early-access release status</h2>
                <p>Public Tech Marketplace price comparison, signed-in UniMe AI study help, Student ID verification, and verified Campus Chat are live now. Campus Buy &amp; Sell (v1.1), peer IT services, and boarding are planned next.</p>
              </div>
              <div className="status-questions">
                <div><h3>How do I sign in &amp; get verified?</h3><p>Sign in with your Google account in seconds. Official Sri Lankan university emails verify automatically, or submit your Student ID in settings. <Link href="/student-tools" style={{ textDecoration: "underline" }}>See eligibility &amp; tools</Link>.</p></div>
                <div><h3>What comes next?</h3><p>Campus Buy &amp; Sell for verified students (v1.1), peer IT services, and campus boarding.</p></div>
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
                  <p>A platform for university students in Sri Lanka.</p>
                  <span className="footer-status"><i aria-hidden="true" />Early access · Live in Sri Lanka</span>
                </div>

                <FooterDirectory surveyUrl={SURVEY_URL} whatsappUrl={WHATSAPP_URL} />
              </div>

              <div className="footer__legal">
                <span>© 2026 UniMe</span>
                <div className="footer__legal-right">
                  <span>Early-access platform · Sri Lanka</span>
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
