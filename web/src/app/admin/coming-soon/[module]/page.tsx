import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminContext } from "@/lib/auth/admin";
import { roadmap } from "@/lib/admin/roadmap";

export default async function RoadmapPage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  await requireAdminContext(`/admin/coming-soon/${encodeURIComponent(module)}`);
  const item = roadmap.find((entry) => entry.slug === module);
  if (!item) notFound();
  const Icon = item.icon;
  return (
    <section className="admin-panel admin-roadmap-card">
      <Icon size={28} aria-hidden />
      <div><span className="admin-badge">Coming soon</span><h1>{item.title}</h1></div>
      <h2>Planned tools</h2>
      <ul>{item.plans.map((plan) => <li key={plan}>{plan}</li>)}</ul>
      <Link className="admin-button" href="/admin">Back to overview</Link>
    </section>
  );
}
