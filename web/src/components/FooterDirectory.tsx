"use client";

import { useState } from "react";

type FooterLink = {
  href: string;
  label: string;
  badge?: string;
  badgeLive?: boolean;
  external?: boolean;
};

type FooterGroup = {
  id: string;
  title: string;
  links: FooterLink[];
};

export default function FooterDirectory({
  surveyUrl,
  whatsappUrl,
}: {
  surveyUrl: string;
  whatsappUrl: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  const groups: FooterGroup[] = [
    {
      id: "services",
      title: "Services",
      links: [
        { href: "/marketplace", label: "Tech price comparison", badge: "Live", badgeLive: true },
        { href: "/student-tools", label: "UniMe AI & campus chat", badge: "Sign in", badgeLive: true },
        { href: "#coding", label: "Coding support" },
        { href: "#web-apps", label: "Web & apps" },
        { href: "#iot", label: "IoT & electronics" },
        { href: "#it-tutoring", label: "IT tutoring" },
      ],
    },
    {
      id: "platform",
      title: "Platform",
      links: [
        { href: "/marketplace/guides", label: "Hardware & upgrade guides" },
        { href: "/marketplace/methodology", label: "Price methodology" },
        { href: "#launch-plan", label: "Launch roadmap" },
        { href: "#status", label: "Release status" },
        { href: "/marketplace/campus-p2p", label: "Campus Buy & Sell", badge: "Planned" },
      ],
    },
    {
      id: "participate",
      title: "Trust & Contact",
      links: [
        { href: "/about", label: "About UniMe" },
        { href: "/privacy", label: "Privacy Policy" },
        { href: "/terms", label: "Terms of Use" },
        { href: "/contact", label: "Contact & Feedback" },
        { href: surveyUrl, label: "Campus survey", badge: "Open", badgeLive: true, external: true },
        { href: whatsappUrl, label: "WhatsApp channel", badge: "Live", badgeLive: true, external: true },
      ],
    },
  ];

  return (
    <div className="footer-cols">
      {groups.map((group) => {
        const isOpen = openId === group.id;
        const panelId = `footer-panel-${group.id}`;
        return (
          <div className="footer-col" data-open={isOpen ? "true" : "false"} key={group.id}>
            <h3>
              <button
                type="button"
                className="footer-col__trigger"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId((prev) => (prev === group.id ? null : group.id))}
              >
                <span>{group.title}</span>
                <span className="footer-col__meta" aria-hidden="true">
                  <span className="footer-col__count">{group.links.length}</span>
                  <svg className="footer-col__chev" width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </button>
            </h3>
            <div className="footer-col__panel" id={panelId}>
              <div className="footer-col__inner">
                <ul>
                  {group.links.map((link) => (
                    <li key={`${group.id}-${link.label}`}>
                      <a
                        href={link.href}
                        target={link.external ? "_blank" : undefined}
                        rel={link.external ? "noopener noreferrer" : undefined}
                      >
                        <span>{link.label}</span>
                        {link.badge && (
                          <span className={link.badgeLive ? "footer-badge footer-badge--live" : "footer-badge"}>
                            {link.badge}
                          </span>
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
