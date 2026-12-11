export default function HeroVisual() {
  return (
    <div className="hero-stage-3d" aria-hidden="true">
      {/* Subtle architectural blueprint grid & animated signal traces */}
      <svg className="hero-blueprint" viewBox="0 0 540 420" fill="none">
        <defs>
          <pattern id="bp-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1" />
            <circle cx="0" cy="0" r="1.35" fill="currentColor" fillOpacity="0.24" />
          </pattern>
          <radialGradient id="bp-fade" cx="50%" cy="50%" r="54%">
            <stop offset="0%" stopColor="#fff" stopOpacity="1" />
            <stop offset="72%" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="bp-mask">
            <rect width="540" height="420" fill="url(#bp-fade)" />
          </mask>
        </defs>

        <g mask="url(#bp-mask)">
          <rect width="540" height="420" fill="url(#bp-grid)" />

          {/* Isometric architectural axes */}
          <path className="bp-draw" d="M 48 250 L 270 122 L 492 250 L 270 378 Z" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.1" strokeDasharray="4 5" />
          <path className="bp-draw" d="M 110 250 L 270 158 L 430 250 L 270 342 Z" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1" />

          {/* Animated circuit / campus signal traces */}
          <path className="bp-trace bp-trace--1 bp-draw" pathLength={1} d="M 74 282 L 154 282 L 194 242 L 298 242" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />

          <path className="bp-trace bp-trace--2 bp-draw" pathLength={1} d="M 468 148 L 392 148 L 352 188 L 260 188" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />

          <path className="bp-trace bp-trace--3 bp-draw" pathLength={1} d="M 270 72 L 270 132 L 328 166" stroke="currentColor" strokeOpacity="0.26" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />

          {/* Blueprint junction nodes */}
          <circle className="bp-node" cx="74" cy="282" r="3" fill="var(--p-bg)" stroke="var(--action)" strokeWidth="1.5" />
          <circle className="bp-node" cx="468" cy="148" r="3" fill="var(--p-bg)" stroke="var(--action)" strokeWidth="1.5" />
          <circle className="bp-node" cx="270" cy="72" r="3" fill="var(--p-bg)" stroke="var(--action)" strokeWidth="1.5" />
          <circle className="bp-node" cx="194" cy="242" r="2.5" fill="var(--action)" fillOpacity="0.55" />
          <circle className="bp-node" cx="352" cy="188" r="2.5" fill="var(--action)" fillOpacity="0.55" />
        </g>

        {/* Minimal corner blueprint registration marks */}
        <g className="bp-corners" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2">
          <path d="M 18 28 V 18 H 28" />
          <path d="M 522 28 V 18 H 512" />
          <path d="M 18 392 V 402 H 28" />
          <path d="M 522 392 V 402 H 512" />
        </g>
        <text x="34" y="25" className="bp-meta" data-decode="UNIME // CAMPUS PILOT">UNIME // CAMPUS PILOT</text>
        <text x="506" y="400" textAnchor="end" className="bp-meta" data-decode="LK · 01">LK · 01</text>
      </svg>

      {/* Lightweight signal pulse overlay isolated from masked blueprint grid */}
      <svg className="hero-blueprint-pulses" viewBox="0 0 540 420" fill="none" aria-hidden="true">
        <path className="bp-pulse bp-pulse--1" d="M 74 282 L 154 282 L 194 242 L 298 242" stroke="var(--spark)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path className="bp-pulse bp-pulse--2" d="M 468 148 L 392 148 L 352 188 L 260 188" stroke="var(--spark)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path className="bp-pulse bp-pulse--3" d="M 270 72 L 270 132 L 328 166" stroke="var(--spark)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      {/* 3D Isometric floating vector stack */}
      <div className="iso-scene">
        <div className="iso-rig">
          {/* Layer 1: Ground shadow plate */}
          <div className="iso-shadow" />

          {/* Layer 2: Boarding & Campus Life (bottom-right depth) */}
          <div className="iso-card iso-card--campus">
            <div className="iso-card__float">
              <div className="iso-card__head">
                <span className="iso-icon">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                    <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                  </svg>
                </span>
                <span className="iso-tag">Later stage</span>
              </div>
              <span className="iso-card__title">Boarding &amp; rentals</span>
              <span className="iso-card__meta">Campus housing &amp; shared gear</span>
            </div>
          </div>

          {/* Layer 3: IoT & Electronics (lower-left) */}
          <div className="iso-card iso-card--iot">
            <div className="iso-card__float">
              <div className="iso-card__head">
                <span className="iso-icon">
                  <svg viewBox="0 0 24 24" fill="none">
                    <rect x="7" y="7" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="1.7" />
                    <path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                  </svg>
                </span>
                <span className="iso-led" />
              </div>
              <span className="iso-card__title">IoT &amp; electronics</span>
              <span className="iso-bars">
                <span style={{ width: "78%" }} />
                <span style={{ width: "52%" }} />
              </span>
            </div>
          </div>

          {/* Layer 4: Coding & Web/Apps (center primary card) */}
          <div className="iso-card iso-card--coding">
            <div className="iso-card__float">
              <div className="iso-card__head">
                <span className="iso-icon iso-icon--solid">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="m8.5 8.5-3.5 3.5 3.5 3.5M15.5 8.5 19 12l-3.5 3.5M13.5 6.5l-3 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="iso-tag">Peer support</span>
              </div>
              <span className="iso-card__title">Coding &amp; web apps</span>
              <span className="iso-code">
                <span><i>const</i> pilot = &quot;campus&quot;;</span>
                <span><i>debug</i>(code, setup);<b className="iso-cursor" /></span>
              </span>
            </div>
          </div>

          {/* Layer 5: Tech Marketplace (elevated dark-teal focal card) */}
          <div className="iso-card iso-card--market">
            <div className="iso-card__float">
              <div className="iso-card__head">
                <span className="iso-icon iso-icon--inv">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                    <path d="M4 7.5 12 12l8-4.5M12 12v9" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="iso-pill-inv">Pilot</span>
              </div>
              <span className="iso-card__title">Tech marketplace</span>
              <span className="iso-card__meta">Kits, laptops &amp; study gear</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
