import Link from "next/link";
import Brand from "./Brand";

export default function SiteFooter() {
  return (
    <footer className="site-footer" aria-label="Site footer">
      <div className="wrap site-footer__inner">
        <div className="site-footer__brand">
          <Link className="nav__logo" href="/" aria-label="UniMe home">
            <Brand />
          </Link>
          <p className="site-footer__tagline">
            Early-access platform for Sri Lankan university students: local tech price comparison,
            UniMe AI study help, and verified campus chat.
          </p>
          <p className="site-footer__meta">Early access · Sri Lanka · © 2026 UniMe</p>
        </div>

        <nav className="site-footer__nav" aria-label="Footer navigation">
          <div className="site-footer__col">
            <h2>Marketplace</h2>
            <ul>
              <li>
                <Link href="/marketplace">Tech Marketplace</Link>
              </li>
              <li>
                <Link href="/marketplace/electronics-iot">Electronics &amp; IoT</Link>
              </li>
              <li>
                <Link href="/marketplace/laptop-accessories">Laptop &amp; Desktop</Link>
              </li>
              <li>
                <Link href="/marketplace/project-kits-lab">Project Kits &amp; Lab</Link>
              </li>
              <li>
                <Link href="/marketplace/methodology">Price Methodology</Link>
              </li>
            </ul>
          </div>

          <div className="site-footer__col">
            <h2>Guides &amp; Tools</h2>
            <ul>
              <li>
                <Link href="/marketplace/guides">All Buying Guides</Link>
              </li>
              <li>
                <Link href="/marketplace/guides/esp32-devkit-v1">ESP32 DevKit V1 Guide</Link>
              </li>
              <li>
                <Link href="/marketplace/guides/arduino-uno-r3-ch340">Arduino Uno R3 Guide</Link>
              </li>
              <li>
                <Link href="/marketplace/guides/student-laptop-upgrade">Laptop Upgrade Guide</Link>
              </li>
              <li>
                <Link href="/student-tools">UniMe AI &amp; Campus Chat</Link>
              </li>
            </ul>
          </div>

          <div className="site-footer__col">
            <h2>Trust &amp; Legal</h2>
            <ul>
              <li>
                <Link href="/about">About UniMe</Link>
              </li>
              <li>
                <Link href="/privacy">Privacy Policy</Link>
              </li>
              <li>
                <Link href="/terms">Terms of Use</Link>
              </li>
              <li>
                <Link href="/contact">Contact &amp; Report Prices</Link>
              </li>
              <li>
                <a
                  href="https://github.com/anjanadulan/UniMe"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub ↗
                </a>
              </li>
            </ul>
          </div>
        </nav>
      </div>
    </footer>
  );
}
