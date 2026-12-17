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

    for (const file of files) {
      if (file.size > 4 * 1024 * 1024) continue;
      const buffer = await file.arrayBuffer();
      const base64 = Buffer.from(buffer).toString("base64");
      // data URL utilisable directement comme src d'image et stockable en DB
      urls.push(`data:${file.type};base64,${base64}`);
    }

    return Response.json({ urls });
  });
}
