import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Header from "@/components/dashboard/Header";
import StatsCard from "@/components/dashboard/StatsCard";
import { formatDate } from "@/lib/utils";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Statistiques — Officier" };

export default async function OfficierStatsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) redirect("/sign-in");
  if (user.role === "CITOYEN") redirect("/citoyen");

  const [
    totalDeclarations,
    enAttente,
    validees,
    rejetees,
    totalExtraits,
    valideesParMoi,
    rejeteesParMoi,
    dernieresActions,
  ] = await Promise.all([
    prisma.declaration.count(),
    prisma.declaration.count({ where: { statut: "EN_ATTENTE" } }),
    prisma.declaration.count({ where: { statut: "VALIDEE" } }),
    prisma.declaration.count({ where: { statut: "REJETEE" } }),
    prisma.extrait.count(),
    prisma.declaration.count({
      where: { statut: "VALIDEE", officierId: user.id },
    }),
    prisma.declaration.count({
      where: { statut: "REJETEE", officierId: user.id },
    }),
    prisma.declaration.findMany({
      where: { officierId: user.id },
      omit: { photoUrls: true }, // les pièces jointes (lourdes) se chargent à part
      include: { citoyen: { select: { nom: true, prenom: true } } },
      orderBy: { updatedAt: "desc" },
      take: 8,
    }),
  ]);

  const tauxValidationGlobal =
    totalDeclarations > 0
      ? Math.round((validees / totalDeclarations) * 100)
      : 0;

  const tauxValidationPersonnel =
    valideesParMoi + rejeteesParMoi > 0
      ? Math.round((valideesParMoi / (valideesParMoi + rejeteesParMoi)) * 100)
      : 0;

  return (
    <>
      <Header
        title="Statistiques"
        subtitle="Vue d'ensemble de l'activité de la plateforme"
      />

      <div className="db-content animate-fade-up">
        {/* ── Vue globale ── */}
        <div style={{ marginBottom: "0.75rem" }}>
          <span
            style={{
              fontSize: "0.78rem",
              letterSpacing: "0",
              color: "var(--db-text-soft)",
            }}
          >
            Vue globale
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "1rem",
            marginBottom: "1rem",
          }}
          className="officier-stats-grid"
        >
          <StatsCard
            label="Total déclarations"
            value={totalDeclarations}
            color="orange"
          />
          <StatsCard
            label="En attente"
            value={enAttente}
            color="green"
            sub="À traiter"
          />
          <StatsCard
            label="Validées"
            value={validees}
            color="green"
            sub={`${tauxValidationGlobal}% du total`}
          />
          <StatsCard label="Rejetées" value={rejetees} color="dark" />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, 1fr)",
            gap: "1rem",
            marginBottom: "2.5rem",
          }}
          className="officier-stats-grid"
        >
          <StatsCard
            label="Extraits délivrés"
            value={totalExtraits}
            color="orange"
            sub="Sur toutes les déclarations validées"
          />
          <StatsCard
            label="Taux de validation global"
            value={`${tauxValidationGlobal}%`}
            color="green"
          />
        </div>

        {/* ── Mon activité ── */}
        <div style={{ marginBottom: "0.75rem" }}>
          <span
            style={{
              fontSize: "0.78rem",
              letterSpacing: "0",
              color: "var(--db-text-soft)",
            }}
          >
            Mon activité
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "1rem",
            marginBottom: "2.5rem",
          }}
          className="officier-stats-grid"
        >
          <StatsCard
            label="Validées par moi"
            value={valideesParMoi}
            color="green"
          />
          <StatsCard
            label="Rejetées par moi"
            value={rejeteesParMoi}
            color="white"
          />
          <StatsCard
            label="Mon taux de validation"
            value={`${tauxValidationPersonnel}%`}
            color="orange"
            sub={`Sur ${valideesParMoi + rejeteesParMoi} dossier${valideesParMoi + rejeteesParMoi > 1 ? "s" : ""} traité${valideesParMoi + rejeteesParMoi > 1 ? "s" : ""}`}
          />
        </div>

        {/* ── Dernières actions ── */}
        {dernieresActions.length > 0 && (
          <section>
            <h2
              style={{
                fontFamily: "inherit",
                fontSize: "1.25rem",
                fontWeight: 600,
                marginBottom: "1rem",
              }}
            >
              Mes dernières actions
            </h2>
            <div
              style={{
                border: "1px solid var(--db-border)",
                borderRadius: "8px",
                overflowX: "auto",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  tableLayout: "auto",
                  minWidth: "500px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom: "1px solid var(--db-border)",
                      background: "var(--db-surface-2)",
                      color: "var(--db-text)",
                    }}
                  >
                    {["Enfant", "Citoyen", "Décision", "Date"].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "0.75rem 1rem",
                          textAlign: "left",
                          fontSize: "0.78rem",
                          letterSpacing: "0",
                          color: "var(--db-text-soft)",
                          fontWeight: 500,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {dernieresActions.map((d, i) => (
                    <tr
                      key={d.id}
                      style={{
                        borderBottom:
                          i < dernieresActions.length - 1
                            ? "1px solid var(--db-border)"
                            : "none",
                      }}
                    >
                      <td
                        style={{
                          padding: "0.875rem 1rem",
                          fontWeight: 500,
                          fontSize: "0.88rem",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {d.prenomEnfant} {d.nomEnfant}
                      </td>
                      <td
                        style={{
                          padding: "0.875rem 1rem",
                          fontSize: "0.82rem",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {d.citoyen.prenom} {d.citoyen.nom}
                      </td>
                      <td
                        style={{
                          padding: "0.875rem 1rem",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.78rem",
                            letterSpacing: "0",
                            padding: "0.2rem 0.65rem",
                            borderRadius: "8px",
                            background:
                              d.statut === "VALIDEE"
                                ? "rgba(34,197,94,0.1)"
                                : "rgba(239,68,68,0.1)",
                            color:
                              d.statut === "VALIDEE" ? "#0b6b36" : "#b42318",
                          }}
                        >
                          {d.statut === "VALIDEE" ? "✓ Validée" : "✗ Rejetée"}
                        </span>
                      </td>
                      <td
                        style={{
                          padding: "0.875rem 1rem",
                          fontSize: "0.78rem",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatDate(d.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {dernieresActions.length === 0 && (
          <div
            style={{
              border: "1px solid var(--db-border)",
              borderRadius: "8px",
              padding: "3rem",
              textAlign: "center",
              fontSize: "0.85rem",
            }}
          >
            Vous n&apos;avez pas encore traité de déclaration.
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 768px) {
          .officier-stats-grid {
            grid-template-columns: repeat(2, 1fr) !important;
          }
        }
      `}</style>
    </>
  );
}
