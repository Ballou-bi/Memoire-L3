import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import Header from "@/components/dashboard/Header";
import { StatusBadge, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Déclarations — Officier" };

interface Props {
  searchParams: Promise<{ statut?: string; page?: string }>;
}

export default async function OfficierDeclarationsPage({
  searchParams,
}: Props) {
  const { statut: filterStatut, page: pageStr } = await searchParams;

  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) redirect("/sign-in");
  if (user.role === "CITOYEN") redirect("/citoyen");

  const page = parseInt(pageStr ?? "1");
  const limit = 15;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (
    filterStatut &&
    ["EN_ATTENTE", "VALIDEE", "REJETEE"].includes(filterStatut)
  ) {
    where.statut = filterStatut;
  }

  const [declarations, total] = await Promise.all([
    prisma.declaration.findMany({
      where,
      omit: { photoUrls: true }, // les pièces jointes (lourdes) se chargent à part
      include: {
        citoyen: { select: { nom: true, prenom: true, email: true } },
        officier: { select: { nom: true, prenom: true } },
        acte: true,
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.declaration.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  // ← URL de base selon le rôle
  const baseUrl = user.role === "ADMIN" ? "/admin" : "/officier";
  const declarationUrl = (id: string) =>
    user.role === "ADMIN"
      ? `/admin/declarations/${id}`
      : `/officier/declaration/${id}`;

  const getPages = () => {
    if (totalPages <= 7)
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages: (number | "...")[] = [];
    pages.push(1);
    if (page > 3) pages.push("...");
    for (
      let p = Math.max(2, page - 1);
      p <= Math.min(totalPages - 1, page + 1);
      p++
    ) {
      pages.push(p);
    }
    if (page < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  };

  const paginationUrl = (p: number) =>
    `${baseUrl}/declaration?page=${p}${filterStatut ? `&statut=${filterStatut}` : ""}`;

  const FILTRES = [
    { label: "Toutes", value: "" },
    { label: "En attente", value: "EN_ATTENTE" },
    { label: "Validées", value: "VALIDEE" },
    { label: "Rejetées", value: "REJETEE" },
  ];

  return (
    <>
      <style>{`
        .decl-table { display: block; }
        .decl-cards { display: none; }
        @media (max-width: 1000px) {
          .decl-table { display: none; }
          .decl-cards { display: flex; flex-direction: column; gap: 0.75rem; }
        }
      `}</style>

      <Header
        title="Déclarations"
        subtitle={`${total} déclaration${total > 1 ? "s" : ""} au total`}
      />

      <div className="db-content animate-fade-up">
        {/* Filtres */}
        <div
          style={{
            display: "flex",
            gap: "0.75rem",
            marginBottom: "1.5rem",
            flexWrap: "wrap",
          }}
        >
          {FILTRES.map((f) => (
            <Link
              key={f.value}
              href={`${baseUrl}/declaration${f.value ? `?statut=${f.value}` : ""}`}
              style={{
                padding: "0.4rem 1rem",
                                fontSize: "0.75rem",
                letterSpacing: "0",
                textDecoration: "none",
                fontWeight: 500,
                background:
                  filterStatut === f.value || (!filterStatut && f.value === "")
                    ? "var(--db-green)"
                    : "var(--db-surface)",
                color:
                  filterStatut === f.value || (!filterStatut && f.value === "")
                    ? "#ffffff"
                    : "var(--db-text-soft)",
                border: "1px solid var(--db-border-strong)",
                borderRadius: "8px",
              }}
            >
              {f.label}
            </Link>
          ))}
        </div>

        {declarations.length === 0 ? (
          <EmptyState
            title="Aucune déclaration"
            subtitle="Aucune déclaration ne correspond à ce filtre."
          />
        ) : (
          <>
            {/* ── TABLE DESKTOP ── */}
            <div
              className="decl-table"
              style={{
                border: "1px solid var(--db-border)",
                borderRadius: "8px",
                overflow: "hidden",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  tableLayout: "fixed",
                }}
              >
                <colgroup>
                  <col style={{ width: "18%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "16%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "17%" }} />
                  <col style={{ width: "12%" }} />
                </colgroup>
                <thead>
                  <tr
                    style={{
                      borderBottom: "1px solid var(--db-border)",
                      background: "var(--db-surface-2)",
                    }}
                  >
                    {[
                      "Enfant",
                      "Date naiss.",
                      "Lieu",
                      "Citoyen",
                      "Statut",
                      "N° Acte",
                      "Action",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "0.75rem 1rem",
                          textAlign: h === "Action" ? "center" : "left",
                          fontSize: "0.78rem",
                          letterSpacing: "0",
                          color: "var(--db-text-soft)",
                          fontWeight: 500,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {declarations.map((d, i) => (
                    <tr
                      key={d.id}
                      style={{
                        borderBottom:
                          i < declarations.length - 1
                            ? "1px solid var(--db-border)"
                            : "none",
                      }}
                    >
                      <td
                        style={{
                          padding: "0.875rem 1rem",
                          fontWeight: 500,
                          fontSize: "0.85rem",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          color: "var(--db-text)",
                        }}
                      >
                        {d.prenomEnfant} {d.nomEnfant}
                      </td>
                      <td
                        style={{
                          padding: "0.875rem 1rem",
                          fontSize: "0.8rem",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {formatDate(d.dateNaissance)}
                      </td>
                      <td
                        style={{
                          padding: "0.875rem 1rem",
                          fontSize: "0.8rem",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          color: "var(--db-text-soft)",
                        }}
                      >
                        {d.lieuNaissance}
                      </td>
                      <td
                        style={{
                          padding: "0.875rem 1rem",
                          fontSize: "0.8rem",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {d.citoyen.prenom} {d.citoyen.nom}
                      </td>
                      <td style={{ padding: "0.875rem 1rem" }}>
                        <StatusBadge statut={d.statut} />
                      </td>
                      <td
                        style={{
                          padding: "0.875rem 1rem",
                          fontSize: "0.78rem",
                          color: "var(--db-green)",
                          fontWeight: 500,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          fontFamily: "monospace",
                        }}
                      >
                        {d.acte?.numero ?? "—"}
                      </td>
                      <td
                        style={{
                          padding: "0.875rem 1rem",
                          textAlign: "center",
                        }}
                      >
                        {d.statut === "EN_ATTENTE" ? (
                          <Link
                            href={declarationUrl(d.id)}
                            style={{
                              display: "inline-block",
                              background: "rgba(247,127,0,0.1)",
                              border: "1px solid rgba(247,127,0,0.3)",
                              color: "#a85a00",
                              padding: "0.3rem 0.75rem",
                              borderRadius: "8px",
                              textDecoration: "none",
                              fontSize: "0.78rem",
                              fontWeight: 500,
                              letterSpacing: "0",
                              whiteSpace: "nowrap",
                            }}
                          >
                            Traiter →
                          </Link>
                        ) : (
                          <Link
                            href={declarationUrl(d.id)}
                            style={{
                              fontSize: "0.75rem",
                              color: "#a85a00",
                              textDecoration: "none",
                              whiteSpace: "nowrap",
                            }}
                          >
                            Voir →
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ── CARDS MOBILE ── */}
            <div className="decl-cards">
              {declarations.map((d) => (
                <Link
                  key={d.id}
                  href={declarationUrl(d.id)}
                  style={{ textDecoration: "none" }}
                >
                  <div
                    style={{
                      background: "var(--db-surface-2)",
                      border: "1px solid var(--db-border)",
                      borderRadius: "12px",
                      padding: "1rem 1.25rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.6rem",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "0.75rem",
                      }}
                    >
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: "0.92rem",
                          color: "var(--db-text)",
                        }}
                      >
                        {d.prenomEnfant} {d.nomEnfant}
                      </span>
                      <StatusBadge statut={d.statut} />
                    </div>

                    <div
                      style={{
                        display: "flex",
                        gap: "1rem",
                        fontSize: "0.78rem",
                        color: "var(--db-text-soft)",
                        flexWrap: "wrap",
                      }}
                    >
                      <span>📅 {formatDate(d.dateNaissance)}</span>
                      <span>📍 {d.lieuNaissance}</span>
                    </div>

                    <div
                      style={{
                        fontSize: "0.78rem",
                        color: "var(--db-text-soft)",
                      }}
                    >
                      👤 {d.citoyen.prenom} {d.citoyen.nom}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginTop: "0.25rem",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.78rem",
                          color: "var(--db-green)",
                          fontFamily: "monospace",
                          fontWeight: 500,
                        }}
                      >
                        {d.acte?.numero ?? "Pas encore d'acte"}
                      </span>
                      {d.statut === "EN_ATTENTE" ? (
                        <span
                          style={{
                            background: "rgba(247,127,0,0.12)",
                            border: "1px solid rgba(247,127,0,0.35)",
                            color: "#a85a00",
                            padding: "0.3rem 0.875rem",
                            borderRadius: "6px",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                          }}
                        >
                          Traiter →
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: "0.78rem",
                            color: "#a85a00",
                          }}
                        >
                          Voir →
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  justifyContent: "center",
                  marginTop: "1.5rem",
                  flexWrap: "wrap",
                }}
              >
                {page > 1 && (
                  <Link
                    href={paginationUrl(page - 1)}
                    style={{
                      padding: "0 0.75rem",
                      height: "32px",
                      display: "flex",
                      alignItems: "center",
                      borderRadius: "8px",
                      fontSize: "0.8rem",
                      textDecoration: "none",
                      background: "var(--db-surface-2)",
                      color: "var(--db-text)",
                      border: "1px solid var(--db-border)",
                    }}
                  >
                    ← Préc.
                  </Link>
                )}

                {getPages().map((p, i) =>
                  p === "..." ? (
                    <span
                      key={`ellipsis-${i}`}
                      style={{
                        width: "32px",
                        height: "32px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "0.8rem",
                        color: "var(--db-text-soft)",
                      }}
                    >
                      …
                    </span>
                  ) : (
                    <Link
                      key={p}
                      href={paginationUrl(p as number)}
                      style={{
                        width: "32px",
                        height: "32px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: "8px",
                        fontSize: "0.8rem",
                        textDecoration: "none",
                        background:
                          p === page ? "var(--db-green)" : "var(--db-surface)",
                        color: p === page ? "#ffffff" : "var(--db-text-soft)",
                        border:
                          p === page
                            ? "1px solid #f77f00"
                            : "1px solid var(--db-border)",
                        fontWeight: p === page ? 600 : 400,
                      }}
                    >
                      {p}
                    </Link>
                  ),
                )}

                {page < totalPages && (
                  <Link
                    href={paginationUrl(page + 1)}
                    style={{
                      padding: "0 0.75rem",
                      height: "32px",
                      display: "flex",
                      alignItems: "center",
                      borderRadius: "8px",
                      fontSize: "0.8rem",
                      textDecoration: "none",
                      background: "var(--db-surface-2)",
                      color: "var(--db-text)",
                      border: "1px solid var(--db-border)",
                    }}
                  >
                    Suiv. →
                  </Link>
                )}

                <span
                  style={{
                    fontSize: "0.78rem",
                    color: "var(--db-text-soft)",
                    marginLeft: "0.5rem",
                  }}
                >
                  Page {page} / {totalPages}
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
