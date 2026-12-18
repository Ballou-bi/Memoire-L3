import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRole } from "@/lib/auth";
import { withErrorHandler } from "@/lib/utils";
import { DeclarationSchema, PaginationSchema } from "@/lib/validations";

// ─────────────────────────────────────────
// GET /api/declarations
// ─────────────────────────────────────────
export async function GET(req: NextRequest) {
  return withErrorHandler(async () => {
    const { user, role } = await requireAuth();

    const { searchParams } = new URL(req.url);
    const parsed = PaginationSchema.safeParse({
      page: searchParams.get("page"),
      limit: searchParams.get("limit"),
      statut: searchParams.get("statut"),
      search: searchParams.get("search"),
    });

    if (!parsed.success) {
      return Response.json({ error: "Paramètres invalides" }, { status: 400 });
    }

    const { page, limit, statut, search } = parsed.data;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (role === "CITOYEN") where.citoyenId = user.id;
    if (role === "OFFICIER")
      where.OR = [{ statut: "EN_ATTENTE" }, { officierId: user.id }];
    if (statut) where.statut = statut;
    if (search) {
      where.OR = [
        { nomEnfant: { contains: search, mode: "insensitive" } },
        { prenomEnfant: { contains: search, mode: "insensitive" } },
        { lieuNaissance: { contains: search, mode: "insensitive" } },
      ];
    }

    const [declarations, total] = await Promise.all([
      prisma.declaration.findMany({
        where,
        omit: { photoUrls: true }, // les pièces jointes (lourdes) se chargent à part
        include: {
          citoyen: { select: { nom: true, prenom: true, email: true } },
          officier: { select: { nom: true, prenom: true } },
          acte: true,
          _count: { select: { extraits: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.declaration.count({ where }),
    ]);

    return Response.json({
      declarations,
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  });
}

// ─────────────────────────────────────────
// POST /api/declarations  — JSON classique
// Les photos sont déjà uploadées via Uploadthing
// et leurs URLs arrivent dans le body JSON
// ─────────────────────────────────────────
export async function POST(req: Request) {
  return withErrorHandler(async () => {
    const { user } = await requireRole("CITOYEN");

    const body = await req.json(); // ← redevient .json()
    const parsed = DeclarationSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { error: "Données invalides", details: parsed.error.flatten() },
        { status: 422 },
      );
    }
    console.log(
      "[Declaration] body reçu:",
      JSON.stringify(parsed.data, null, 2),
    );
    const declaration = await prisma.declaration.create({
      data: {
        ...parsed.data,
        dateNaissance: new Date(parsed.data.dateNaissance),
        citoyenId: user.id,
        statut: "EN_ATTENTE",
        photoUrls: parsed.data.photoUrls ?? [], // ← URLs Uploadthing
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "DECLARATION_CREEE",
        details: {
          declarationId: declaration.id,
          photosCount: declaration.photoUrls.length,
        },
      },
    });

    try {
      const { sendDeclarationSoumise } = await import("@/lib/emails");
      await sendDeclarationSoumise({
        email: user.email,
        prenom: user.prenom,
        prenomEnfant: declaration.prenomEnfant,
        nomEnfant: declaration.nomEnfant,
        declarationId: declaration.id,
      });
    } catch (err) {
      console.error("[Email] Erreur envoi déclaration soumise:", err);
    }

    return Response.json({ declaration }, { status: 201 });
  });
}
