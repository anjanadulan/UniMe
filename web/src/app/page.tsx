import GsapMotion from "@/components/GsapMotion";
import Navbar from "@/components/Navbar";
import Brand from "@/components/Brand";
import HeroVisual from "@/components/HeroVisual";
import FooterDirectory from "@/components/FooterDirectory";
import ShareButton from "@/components/ShareButton";
import CornerBot from "@/components/CornerBot";

const SURVEY_URL = "https://forms.gle/uFRiuPY5a9wJiV566";
const WHATSAPP_URL = "https://whatsapp.com/channel/0029Vb9lcpwEKyZLkdhN9J3R";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://uni-me.vercel.app";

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
      "@id": "https://uni-me.vercel.app/#app",
      name: "UniMe",
      url: "https://uni-me.vercel.app/",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web",
      description:
        "Pre-launch campus pilot web platform for Sri Lankan university students to vote on proposed IT support services and a student tech marketplace.",
      provider: {
        "@id": "https://uni-me.vercel.app/#organization",
      },
    },
    {
      "@type": "ItemList",
      "@id": "https://uni-me.vercel.app/#proposed-services",
      name: "Proposed UniMe Campus Services",
      itemListElement: itServices.map((service, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "Service",
          name: service.name,
          description: service.detail,
          areaServed: "Sri Lanka",
          url: `https://uni-me.vercel.app/#${service.id}`,
        },
      })),
    },
    {
      "@type": "FAQPage",
      "@id": "https://uni-me.vercel.app/#faq-schema",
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
                <p className="hero__lead">We’re building one place to buy and sell essentials, find boarding, rent useful things and offer your skills. For university students in Sri Lanka.</p>
                <div className="btn-row">
                  <a className="btn btn--primary" href={SURVEY_URL} target="_blank" rel="noopener noreferrer">Vote what launches first</a>
                  <a className="btn btn--secondary" href="#launch-plan">See proposed services</a>
                </div>
                <p className="development-note">Takes ~3 minutes · Your answers decide what we build first · Registration isn’t open yet.</p>
              </div>
              <HeroVisual />
            </div>
            <dl className="hero__facts">
              <div><dt>First community</dt><dd>One campus pilot</dd></div>
              <div><dt>Our focus</dt><dd>University life</dd></div>
              <div><dt>Platform status</dt><dd>In development</dd></div>
              <div><dt>Launch date</dt><dd>Not announced</dd></div>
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
                    <a
                      className="category-vote"
                      href={SURVEY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Vote for ${service.name}`}
                    >
                      Vote <span aria-hidden="true">↗</span>
                    </a>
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
                <h2 id="status-h">Development status</h2>
                <p>We’re starting with listing tools, private inquiries and moderation for the campus pilot. This is the first part of UniMe’s wider student platform.</p>
              </div>
              <div className="status-questions">
                <div><h3>When does registration open?</h3><p>There’s no launch date yet. Follow our WhatsApp channel or check this page when the pilot is ready.</p></div>
                <div><h3>What comes after the pilot?</h3><p>Boarding, rentals and student services are planned for later stages.</p></div>
              </div>
              <div className="closing__action">
                <div className="closing__buttons btn-row">
                  <a className="btn btn--primary" href={SURVEY_URL} target="_blank" rel="noopener noreferrer">Shape the pilot (~3 min)</a>
                  <a className="btn btn--secondary" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">Join WhatsApp channel ↗</a>
                  <ShareButton siteUrl={SITE_URL} />
                </div>
                <p className="closing__note">Open to students from any university in Sri Lanka · Your feedback guides the first build.</p>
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
