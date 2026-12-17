"use client";

import Link from "next/link";

interface AdminQuickCardProps {
  label: string;
  href: string;
  desc: string;
}

export default function AdminQuickCard({
  label,
  href,
  desc,
}: AdminQuickCardProps) {
  return (
    <Link href={href} style={{ textDecoration: "none" }}>
      <div
        style={{
          background: "var(--db-surface-2)",
          border: "1px solid var(--db-border)",
          borderRadius: "8px",
          padding: "1.5rem",
          transition: "border-color 0.15s",
          cursor: "pointer",
          height: "100%",
        }}
        onMouseEnter={(e) =>
          (e.currentTarget.style.borderColor = "var(--db-border-strong)")
        }
        onMouseLeave={(e) =>
          (e.currentTarget.style.borderColor = "var(--db-border)")
        }
      >
        <div
          style={{
            fontSize: "0.92rem",
            fontWeight: 500,
            marginBottom: "0.4rem",
            color: "var(--db-text)",
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontSize: "0.78rem",
            color: "var(--db-text-faint)",
          }}
        >
          {desc}
        </div>
        <div
          style={{
            marginTop: "0.75rem",
            fontSize: "0.8rem",
            color: "var(--db-orange-ink)",
          }}
        >
          Accéder →
        </div>
      </div>
    </Link>
  );
}
