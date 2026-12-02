import type { CSSProperties } from "react";
import ScrollReveal from "./ScrollReveal";
import Navbar from "@/components/Navbar";
import Brand from "@/components/Brand";
import HeroVisual from "@/components/HeroVisual";

const itServices = [
  { id: "coding", name: "Coding support", detail: "Debugging help and explanations so you understand your code." },
  { id: "web-apps", name: "Website and app development", detail: "Help building, improving or fixing a website or app." },
  { id: "iot", name: "IoT and electronics support", detail: "Help with circuits, hardware assembly and project troubleshooting." },
  { id: "computer-setup", name: "Computer setup", detail: "Software installation and configuration for your computer." },
  { id: "it-tutoring", name: "IT assignment tutoring", detail: "Explanations, guidance and feedback to help you learn." },
  { id: "tech-marketplace", name: "Tech marketplace", detail: "Buy and sell computers, accessories, components and project kits." },
];

const delay = (ms: number) => ({ "--reveal-delay": `${ms}ms` }) as CSSProperties;

export default function Home() {
  return (
    <>
      <ScrollReveal />
      <Navbar />

      <main id="top">
        <section className="hero hero--statement" data-enter="" aria-labelledby="hero-h">
          <div className="wrap"><div className="hero-text hero__in">
            <div className="hero-top">
              <div className="hero-copy-block">
                <h1 id="hero-h">A platform for university life.</h1>
                <p className="hero__lead">We’re building one place to buy and sell essentials, find boarding, rent useful things and offer your skills. For university students in Sri Lanka.</p>
                <div className="btn-row"><a className="btn btn--primary" href="#launch-plan">See the launch plan</a></div>
                <p className="development-note">Still in development. Registration isn’t open yet.</p>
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
            <h2 className="plan-heading" id="plan-h" data-reveal="heading" style={delay(0)}>What UniMe will offer.</h2>
            <p className="plan-intro" data-reveal="up" style={delay(60)}>These services are proposed. Your survey responses will help us choose what to launch first.</p>
            <dl className="rows category-rows">
              {itServices.map((service, index) => (
                <div className="category-row" id={service.id} tabIndex={-1} key={service.id} data-reveal="row" style={delay(110 + index * 55)}>
                  <dt>{service.name}</dt>
                  <dd>{service.detail}</dd>
                </div>
              ))}
            </dl>
            <div className="btn-row" data-reveal="up" style={delay(440)}><a className="btn btn--secondary" href="#status">Read development status</a></div>
          </div>
        </section>
      </main>

      <footer className="footer closing footer--statement" id="status" aria-labelledby="status-h">
        <div className="wrap">
          <div className="closing__cta close--type">
            <div className="section-head">
              <h2 id="status-h" data-reveal="heading" style={delay(0)}>Development status</h2>
              <p data-reveal="up" style={delay(60)}>We’re starting with listing tools, private inquiries and moderation for the campus pilot. This is the first part of UniMe’s wider student platform.</p>
            </div>
            <div className="status-questions">
              <div data-reveal="up" style={delay(110)}><h3>When does registration open?</h3><p>There’s no launch date yet. This page will be updated when the pilot is ready.</p></div>
              <div data-reveal="up" style={delay(170)}><h3>What comes after the pilot?</h3><p>Boarding, rentals and student services are planned for later stages.</p></div>
            </div>
            <div className="closing__action" data-reveal="up" style={delay(230)}>
              <a className="btn btn--primary btn--xl" href="#launch-plan">See the launch plan</a>
            </div>
          </div>
          <div className="closing__links" data-reveal="up" style={delay(280)}>
            <div className="footer-line"><a className="nav__logo" href="#top" aria-label="UniMe, back to top"><Brand /></a><span>A platform for university life in Sri Lanka.</span></div>
            <div className="footer__legal"><span>© 2026 UniMe</span><a href="#launch-plan">See the launch plan</a></div>
          </div>
        </div>
      </footer>
    </>
  );
}
