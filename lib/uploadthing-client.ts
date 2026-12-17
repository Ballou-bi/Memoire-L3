// lib/uploadthing-client.ts
// Ce fichier est importé UNIQUEMENT côté client ("use client")
import { generateReactHelpers } from "@uploadthing/react";
import type { OurFileRouter } from "./uploadthing";

export const { useUploadThing, uploadFiles } =
  generateReactHelpers<OurFileRouter>();
