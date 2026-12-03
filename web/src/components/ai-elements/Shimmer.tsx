"use client";

export default function Shimmer({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={`aie-shimmer ${className}`.trim()}>{children}</span>;
}
