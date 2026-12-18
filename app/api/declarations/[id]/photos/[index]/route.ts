import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

const TYPES_AUTORISES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/declarations/[id]/photos/[index]
//
// Sert une pièce justificative (photo ou PDF) d'une déclaration.
// Accès : le citoyen propriétaire, tout officier, tout administrateur.
//
// Pourquoi une route plutôt qu'un lien direct ? Les pièces sont stockées sous
// forme de « data URL » (le fichier encodé en texte dans la base). Les
// navigateurs bloquent l'ouverture d'un data URL dans un nouvel onglet, et
// l'insérer dans la page alourdit chaque affichage. Cette route renvoie le
// vrai fichier, protégé par l'authentification.
// ─────────────────────────────────────────────────────────────────────────────
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; index: string }> },
) {
  try {
    const { id, index } = await params;
    const { user, role } = await requireAuth();

    const i = Number(index);
    if (!Number.isInteger(i) || i < 0) {
      return Response.json({ error: "Index invalide" }, { status: 400 });
    }

    const declaration = await prisma.declaration.findUnique({
      where: { id },
      select: { citoyenId: true, photoUrls: true },
    });

    if (!declaration) {
      return Response.json(
        { error: "Déclaration introuvable" },
        { status: 404 },
      );
    }

    const autorise =
      role === "ADMIN" ||
      role === "OFFICIER" ||
      (role === "CITOYEN" && declaration.citoyenId === user.id);

    if (!autorise) {
      return Response.json({ error: "Accès refusé" }, { status: 403 });
    }

    const url = declaration.photoUrls[i];
    if (!url) {
      return Response.json({ error: "Pièce introuvable" }, { status: 404 });
    }

    // Fichier hébergé ailleurs (ex. Uploadthing) : on redirige simplement.
    if (/^https?:\/\//i.test(url)) {
      return Response.redirect(url, 307);
    }

    const match = /^data:([\w.+/-]+);base64,([\s\S]*)$/.exec(url);
    if (!match) {
      return Response.json({ error: "Format non pris en charge" }, { status: 415 });
    }

    const [, mime, base64] = match;

    // Liste blanche : le type vient du navigateur du citoyen, il ne doit jamais
    // permettre de servir du HTML/SVG (exécution de script chez l'admin).
    if (!TYPES_AUTORISES.has(mime.toLowerCase())) {
      return Response.json({ error: "Type de fichier refusé" }, { status: 415 });
    }
    const bytes = Buffer.from(base64, "base64");

    return new Response(bytes, {
      headers: {
        "Content-Type": mime,
        "Content-Length": String(bytes.length),
        "Content-Disposition": "inline",
        // Documents d'état civil : jamais de cache partagé (CDN/proxy).
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; sandbox",
      },
    });
  } catch (err) {
    // requireAuth lève une Response (401/403) : on la renvoie telle quelle.
    if (err instanceof Response) return err;
    console.error("[Photos] Erreur:", err);
    return Response.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
