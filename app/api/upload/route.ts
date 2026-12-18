// app/api/upload/route.ts
// Route d'upload maison — reçoit les photos en multipart,
// les stocke sur Vercel Blob (prod) ou encode en base64 (dev)
import { requireRole } from "@/lib/auth";
import { withErrorHandler } from "@/lib/utils";

export async function POST(req: Request) {
  return withErrorHandler(async () => {
    await requireRole("CITOYEN");

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];

    if (!files.length) {
      return Response.json({ error: "Aucun fichier reçu" }, { status: 400 });
    }

    const urls: string[] = [];

    const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    const MAX = 4 * 1024 * 1024;

    for (const file of files) {
      if (!TYPES.includes(file.type)) {
        return Response.json(
          { error: `Format non accepté : ${file.name}. Utilisez JPG, PNG ou PDF.` },
          { status: 415 },
        );
      }
      if (file.size > MAX) {
        return Response.json(
          { error: `${file.name} est trop volumineux (max 4 Mo).` },
          { status: 413 },
        );
      }
      const buffer = await file.arrayBuffer();
      const base64 = Buffer.from(buffer).toString("base64");
      // data URL utilisable directement comme src d'image et stockable en DB
      urls.push(`data:${file.type};base64,${base64}`);
    }

    return Response.json({ urls });
  });
}
