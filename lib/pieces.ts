import type { PieceItem } from "@/components/dashboard/PhotoGallery";

/** Détermine, pour chaque pièce jointe, s'il s'agit d'une image ou d'un PDF. */
export function pieceItems(urls: string[] | null | undefined): PieceItem[] {
  return (urls ?? []).map((u) => ({
    type:
      u.startsWith("data:application/pdf") || /\.pdf($|\?)/i.test(u)
        ? "pdf"
        : "image",
  }));
}
