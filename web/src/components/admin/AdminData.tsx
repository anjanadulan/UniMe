import Link from "next/link";
import type { ReactNode } from "react";

export function AdminHeading({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <header className="admin-heading"><div><h1>{title}</h1><p>{description}</p></div>{children && <div className="admin-actions">{children}</div>}</header>;
}

const NUMERIC_HEADERS = new Set(["Users", "Verified", "Pending", "Unverified", "Total", "Messages", "Count", "Signups", "Smart", "Fast"]);

export function AdminTable({ headers, children, empty }: { headers: string[]; children: ReactNode; empty?: string }) {
  const actionsEnd = headers[headers.length - 1] === "Actions";
  return (
    <div className="admin-table-region" role="region" aria-label={headers[0] + " table"} tabIndex={0}>
      <table className={`admin-table${actionsEnd ? " admin-table--actions-end" : ""}`}>
        <thead>
          <tr>
            {headers.map((header) => (
              <th
                scope="col"
                key={header}
                data-align={NUMERIC_HEADERS.has(header) ? "end" : undefined}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{empty ? <tr><td colSpan={headers.length} className="admin-empty">{empty}</td></tr> : children}</tbody>
      </table>
    </div>
  );
}

export function Pager({ page, total, size, path, params }: {
  page: number; total: number; size: number; path: string; params: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  const url = (next: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value && key !== "page") query.set(key, value);
    }
    query.set("page", String(next));
    return `${path}?${query}`;
  };
  return (
    <nav aria-label="Pagination" className="admin-pagination">
      <span>{total.toLocaleString()} results · Page {page} of {pages}</span>
      <div className="admin-actions">
        {page > 1 && <Link className="admin-button" href={url(page - 1)}>Previous</Link>}
        {page < pages && <Link className="admin-button" href={url(page + 1)}>Next</Link>}
      </div>
    </nav>
  );
}

export function Badge({ value }: { value: string }) {
  return <span className="admin-badge" data-value={value}>{value.replaceAll("_", " ")}</span>;
}
