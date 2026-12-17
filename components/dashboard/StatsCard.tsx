import Link from "next/link";

interface StatsCardProps {
  label: string;
  value: string | number;
  sub?: string;
  color?: "orange" | "green" | "white" | "dark";
  /** Conservé pour compatibilité ; n'a plus d'effet visuel. */
  featured?: boolean;
  /** Conservé pour compatibilité ; la flèche n'apparaît que si `href` est défini. */
  arrow?: boolean;
  href?: string;
  icon?: React.ReactNode;
}

/**
 * Carte de statistique. Le style vit dans globals.css (.stat-card) :
 * le survol et le focus clavier sont gérés en CSS, sans JavaScript client.
 */
export default function StatsCard({
  label,
  value,
  sub,
  color = "white",
  href,
  icon,
}: StatsCardProps) {
  const className = `stat-card stat-card--${color}`;

  const inner = (
    <>
      <span className="stat-card__label">
        {icon && <span aria-hidden="true">{icon} </span>}
        {label}
      </span>
      <span className="stat-card__value">{value}</span>
      {sub && <span className="stat-card__sub">{sub}</span>}
      {href && (
        <span className="stat-card__go" aria-hidden="true">
          ↗
        </span>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={className}>
        {inner}
      </Link>
    );
  }

  return <div className={className}>{inner}</div>;
}
