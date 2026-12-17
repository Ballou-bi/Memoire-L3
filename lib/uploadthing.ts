import { createUploadthing, type FileRouter } from "uploadthing/next";
import { auth } from "@clerk/nextjs/server";

const f = createUploadthing();

export const ourFileRouter = {
  certificatMedical: f({
    image: { maxFileSize: "4MB", maxFileCount: 6 },
    pdf: { maxFileSize: "4MB", maxFileCount: 6 },
  })
    .middleware(async () => {
      const { userId } = await auth();
      if (!userId) throw new Error("Non autorisé");
      return { userId };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log(
        "[Uploadthing] Upload OK:",
        file.ufsUrl,
        "par",
        metadata.userId,
      );
      return { url: file.ufsUrl };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
