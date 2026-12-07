import { Megaphone, Flag, House, Wrench } from "lucide-react";

export const roadmap = [
  { slug: "services", title: "Peer IT Services", short: "IT Services", icon: Wrench, plans: ["Manage listings for coding, web and app development, electronics, setup, and tutoring", "Verify student providers", "Track bookings and demand by service"] },
  { slug: "reports", title: "Inquiries & User Reports", short: "Reports", icon: Flag, plans: ["Review private safety inquiries and abuse or scam reports", "Assign cases and record resolutions", "Track open cases and response times"] },
  { slug: "boarding", title: "Boarding & Student Rentals", short: "Boarding", icon: House, plans: ["Manage listings for pilot campuses", "Filter rentals by location and campus", "Review safety verification"] },
  { slug: "announcements", title: "Announcements & Survey Hub", short: "Announcements", icon: Megaphone, plans: ["Manage site-wide announcement banners", "Control campus launch availability", "Summarize survey responses"] },
];
