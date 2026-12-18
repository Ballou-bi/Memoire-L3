"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button, Input, Select } from "@/components/ui";

interface FormData {
  prenomEnfant: string;
  nomEnfant: string;
  dateNaissance: string;
  lieuNaissance: string;
  sexe: string;
  nomPere: string;
  prenomPere: string;
  professionPere: string;
  nationalitePere: string;
  residencePere: string;
  nomMere: string;
  prenomMere: string;
  professionMere: string;
  nationaliteMere: string;
  residenceMere: string;
}

/**
 * Réduit les photos prises au téléphone (souvent 4 à 10 Mo) avant l'envoi :
 * côté le plus long limité à 1600 px, JPEG qualité 0,82. Une photo de document
 * reste parfaitement lisible et pèse ~300 à 700 Ko. Nécessaire car Vercel
 * refuse les requêtes de plus de 4,5 Mo. Les PDF sont envoyés tels quels.
 */
async function compresserImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const MAX = 1600;
    const ratio = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#ffffff"; // évite un fond noir sur les PNG transparents
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
      type: "image/jpeg",
    });
  } catch {
    return file; // navigateur sans createImageBitmap : on garde l'original
  }
}

interface PhotoFile {
  id: string;
  file: File;
  label: string;
  preview: string;
}

const INITIAL: FormData = {
  prenomEnfant: "",
  nomEnfant: "",
  dateNaissance: "",
  lieuNaissance: "",
  sexe: "M",
  nomPere: "",
  prenomPere: "",
  professionPere: "",
  nationalitePere: "",
  residencePere: "",
  nomMere: "",
  prenomMere: "",
  professionMere: "",
  nationaliteMere: "",
  residenceMere: "",
};

const PHOTO_SLOTS = [
  {
    id: "jaune",
    label: "Certificat jaune",
    hint: "Exemplaire remis à la famille",
    color: "#ca8a04",
    colorBg: "rgba(202,138,4,0.08)",
    colorBorder: "rgba(202,138,4,0.45)",
  },
  {
    id: "vert",
    label: "Certificat vert",
    hint: "Exemplaire de l'établissement",
    color: "#16a34a",
    colorBg: "rgba(22,163,74,0.08)",
    colorBorder: "rgba(22,163,74,0.45)",
  },
];

const fieldStyle = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "1rem",
} as const;

export default function DeclarationForm() {
  const router = useRouter();
  const [data, setData] = useState<FormData>(INITIAL);
  const [errors, setErrors] = useState<Partial<FormData>>({});
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>("");
  const [apiError, setApiError] = useState("");

  // Photos
  const [slotPhotos, setSlotPhotos] = useState<
    Record<string, PhotoFile | null>
  >({
    jaune: null,
    vert: null,
  });
  const [extraPhotos, setExtraPhotos] = useState<PhotoFile[]>([]);
  const [photoError, setPhotoError] = useState("");
  const slotRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const extraRef = useRef<HTMLInputElement | null>(null);

  const set =
    (key: keyof FormData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setData((prev) => ({ ...prev, [key]: e.target.value }));
      setErrors((prev) => ({ ...prev, [key]: "" }));
    };

  const handleSlotFile = (slotId: string, file: File) => {
    if (!file.type.match(/image\/(jpeg|png)|application\/pdf/)) return;
    if (file.size > 15 * 1024 * 1024) {
      setPhotoError("Fichier trop volumineux (max 15 Mo).");
      return;
    }
    setPhotoError("");
    const preview = file.type.startsWith("image/")
      ? URL.createObjectURL(file)
      : "";
    setSlotPhotos((prev) => ({
      ...prev,
      [slotId]: {
        id: slotId,
        file,
        label: PHOTO_SLOTS.find((s) => s.id === slotId)?.label ?? slotId,
        preview,
      },
    }));
  };

  const handleExtraFiles = (files: FileList) => {
    const valid: PhotoFile[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.match(/image\/(jpeg|png)|application\/pdf/)) continue;
      if (file.size > 5 * 1024 * 1024) continue;
      valid.push({
        id: crypto.randomUUID(),
        file,
        label: file.name,
        preview: file.type.startsWith("image/")
          ? URL.createObjectURL(file)
          : "",
      });
    }
    setExtraPhotos((prev) => [...prev, ...valid]);
    setPhotoError("");
  };

  const removeSlot = (slotId: string) =>
    setSlotPhotos((prev) => ({ ...prev, [slotId]: null }));
  const removeExtra = (id: string) =>
    setExtraPhotos((prev) => prev.filter((p) => p.id !== id));

  const allPhotoFiles = [
    ...Object.values(slotPhotos)
      .filter(Boolean)
      .map((p) => p!.file),
    ...extraPhotos.map((p) => p.file),
  ];

  const validate = (): boolean => {
    const errs: Partial<FormData> = {};
    if (!data.prenomEnfant) errs.prenomEnfant = "Obligatoire";
    if (!data.nomEnfant) errs.nomEnfant = "Obligatoire";
    if (!data.dateNaissance) errs.dateNaissance = "Obligatoire";
    if (!data.lieuNaissance) errs.lieuNaissance = "Obligatoire";
    if (!data.nomPere) errs.nomPere = "Obligatoire";
    if (!data.prenomPere) errs.prenomPere = "Obligatoire";
    if (!data.nomMere) errs.nomMere = "Obligatoire";
    if (!data.prenomMere) errs.prenomMere = "Obligatoire";
    if (allPhotoFiles.length === 0) {
      setPhotoError("Ajoutez au moins une photo du certificat médical.");
      setErrors(errs);
      return false;
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setApiError("");

    try {
      // ── 1. Upload des photos via la route /api/upload ───────────────
      setUploadProgress("Envoi des photos…");
      console.log("[Submit] Démarrage upload, fichiers:", allPhotoFiles.length);

      const prepared = await Promise.all(allPhotoFiles.map(compresserImage));
      const totalSize = prepared.reduce((n, f) => n + f.size, 0);
      if (totalSize > 3.5 * 1024 * 1024) {
        throw new Error(
          "Les pièces jointes sont trop lourdes (3,5 Mo au total après compression). Retirez-en une ou utilisez des photos moins grandes.",
        );
      }

      const uploadForm = new FormData();
      prepared.forEach((f) => uploadForm.append("files", f));

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: uploadForm,
      });

      if (!uploadRes.ok) {
        const detail = await uploadRes.json().catch(() => null);
        throw new Error(detail?.error ?? "L'envoi des photos a échoué.");
      }

      const { urls: photoUrls } = await uploadRes.json();
      console.log("[Upload] URLs reçues:", photoUrls?.length);

      if (!photoUrls || photoUrls.length === 0) {
        throw new Error("Aucune photo n'a été uploadée.");
      }

      setUploadProgress("");

      // ── 2. Soumettre la déclaration en JSON ───────────────────────────
      console.log("[Submit] Envoi POST /api/declarations…");
      const res = await fetch("/api/declarations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          dateNaissance: new Date(data.dateNaissance).toISOString(),
          photoUrls,
          professionPere: data.professionPere || undefined,
          nationalitePere: data.nationalitePere || undefined,
          residencePere: data.residencePere || undefined,
          professionMere: data.professionMere || undefined,
          nationaliteMere: data.nationaliteMere || undefined,
          residenceMere: data.residenceMere || undefined,
        }),
      });

      console.log("[Submit] Réponse HTTP:", res.status);

      if (!res.ok) {
        const json = await res.json();
        console.error("[Submit] Erreur API:", json);
        setApiError(json.error ?? "Une erreur est survenue");
        return;
      }

      const { declaration } = await res.json();
      console.log("[Submit] Déclaration créée:", declaration.id);
      router.push(`/citoyen/declaration/${declaration.id}`);
    } catch (err) {
      console.error("[Submit] Exception:", err);
      setApiError(
        err instanceof Error ? err.message : "Erreur de connexion. Réessayez.",
      );
    } finally {
      setLoading(false);
      setUploadProgress("");
    }
  };

  const sectionTitle = (t: string) => (
    <div
      style={{
        marginBottom: "1.25rem",
        paddingBottom: "0.75rem",
        borderBottom: "1px solid var(--db-border)",
      }}
    >
      <span
        style={{
          fontSize: "0.78rem",
          letterSpacing: "0",
          color: "var(--db-orange-ink)",
        }}
      >
        {t}
      </span>
    </div>
  );

  return (
    <form
      onSubmit={submit}
      style={{ display: "flex", flexDirection: "column", gap: "2.5rem" }}
    >
      {/* ── Photos du certificat médical ─────────────────────────────── */}
      <section>
        {sectionTitle("Photos du certificat médical de naissance")}

        <div
          style={{
            display: "flex",
            gap: "0.625rem",
            background: "var(--db-green-tint)",
            border: "1px solid var(--db-border)",
            borderRadius: "8px",
            padding: "0.75rem 1rem",
            marginBottom: "1.25rem",
            fontSize: "0.78rem",
            lineHeight: 1.6,
            color: "var(--db-text-soft)",
          }}
        >
          <span style={{ color: "var(--db-orange-ink)", flexShrink: 0 }}>ℹ</span>
          <span>
            Photographiez chaque partie du certificat médical original. Photos
            nettes et bien éclairées. Formats : JPG, PNG, PDF — max 5 Mo par
            fichier.
          </span>
        </div>

        {/* Slots spécifiques */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.75rem",
            marginBottom: "0.875rem",
          }}
        >
          {PHOTO_SLOTS.map((slot) => {
            const photo = slotPhotos[slot.id];
            return (
              <div
                key={slot.id}
                style={{
                  border: photo
                    ? "1px solid var(--db-border)"
                    : "1px dashed var(--db-border-strong)",
                  borderRadius: "6px",
                  padding: "0.875rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                  background: photo
                    ? "var(--db-green-tint)"
                    : "var(--db-surface-2)",
                  cursor: photo ? "default" : "pointer",
                }}
                onClick={() => !photo && slotRefs.current[slot.id]?.click()}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "8px",
                    flexShrink: 0,
                    overflow: "hidden",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "var(--db-surface-2)",
                    border: "1px solid var(--db-border)",
                    position: "relative",
                  }}
                >
                  {photo?.preview ? (
                    <Image
                      src={photo.preview}
                      alt={slot.label}
                      fill
                      style={{ objectFit: "cover" }}
                      unoptimized
                    />
                  ) : (
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#66756c"
                      strokeWidth="1.5"
                    >
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <path d="m21 15-5-5L5 21" />
                    </svg>
                  )}
                  {photo && (
                    <div
                      style={{
                        position: "absolute",
                        bottom: 2,
                        right: 2,
                        width: 14,
                        height: 14,
                        borderRadius: "50%",
                        background: "#22c55e",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <svg
                        width="8"
                        height="8"
                        viewBox="0 0 12 12"
                        fill="none"
                        stroke="white"
                        strokeWidth="2"
                      >
                        <path d="M2 6l3 3 5-5" />
                      </svg>
                    </div>
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: "0.78rem",
                      fontWeight: 500,
                      color: photo
                        ? "var(--db-green)"
                        : "var(--db-text-soft)",
                      marginBottom: "0.15rem",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {photo ? photo.file.name : slot.label}
                  </div>
                  <div
                    style={{
                      fontSize: "0.78rem",
                      color: "var(--db-text-faint)",
                    }}
                  >
                    {photo
                      ? `${(photo.file.size / 1024).toFixed(0)} Ko`
                      : slot.hint}
                  </div>
                </div>

                {photo ? (
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      removeSlot(slot.id);
                    }}
                    style={{
                      flexShrink: 0,
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "var(--db-text-faint)",
                      padding: "4px",
                      lineHeight: 1,
                    }}
                    aria-label="Supprimer"
                  >
                    ✕
                  </button>
                ) : (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#66756c"
                    strokeWidth="2"
                    style={{ flexShrink: 0 }}
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                )}

                <input
                  ref={(el) => {
                    slotRefs.current[slot.id] = el;
                  }}
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleSlotFile(slot.id, file);
                    e.target.value = "";
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Zone drag-and-drop supplémentaire */}
        <div
          style={{
            border: "1px dashed var(--db-border)",
            borderRadius: "6px",
            padding: "1rem",
            textAlign: "center",
            cursor: "pointer",
            background: "var(--db-surface-2)",
          }}
          onClick={() => extraRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files.length)
              handleExtraFiles(e.dataTransfer.files);
          }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#66756c"
            strokeWidth="1.5"
            style={{ marginBottom: "0.4rem" }}
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <p
            style={{
              fontSize: "0.78rem",
              color: "var(--db-text-faint)",
              margin: 0,
            }}
          >
            Autres photos — cliquez ou glissez-déposez
          </p>
          <input
            ref={extraRef}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            multiple
            style={{ display: "none" }}
            onChange={(e) => {
              if (e.target.files) handleExtraFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {extraPhotos.length > 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.5rem",
              marginTop: "0.75rem",
            }}
          >
            {extraPhotos.map((p) => (
              <div
                key={p.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  background: "var(--db-surface-2)",
                  border: "1px solid var(--db-border)",
                  borderRadius: "8px",
                  padding: "4px 10px",
                  fontSize: "0.78rem",
                  color: "var(--db-text-soft)",
                }}
              >
                <span style={{ color: "#0b6b36" }}>✓</span>
                <span
                  style={{
                    maxWidth: 120,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {p.file.name}
                </span>
                <button
                  type="button"
                  onClick={() => removeExtra(p.id)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--db-text-faint)",
                    padding: 0,
                    lineHeight: 1,
                  }}
                  aria-label="Supprimer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        {photoError && (
          <p
            style={{
              fontSize: "0.75rem",
              color: "#b42318",
              marginTop: "0.5rem",
            }}
          >
            {photoError}
          </p>
        )}
      </section>

      {/* ── Enfant ────────────────────────────────────────────────────── */}
      <section>
        {sectionTitle("Informations de l'enfant")}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={fieldStyle}>
            <Input
              label="Prénom"
              value={data.prenomEnfant}
              onChange={set("prenomEnfant")}
              error={errors.prenomEnfant}
              placeholder="Ex : Fatou"
              required
            />
            <Input
              label="Nom de famille"
              value={data.nomEnfant}
              onChange={set("nomEnfant")}
              error={errors.nomEnfant}
              placeholder="Ex : Diallo"
              required
            />
          </div>
          <div style={fieldStyle}>
            <Input
              label="Date de naissance"
              type="date"
              value={data.dateNaissance}
              onChange={set("dateNaissance")}
              error={errors.dateNaissance}
              required
            />
            <Select
              label="Sexe"
              value={data.sexe}
              onChange={set("sexe")}
              options={[
                { value: "M", label: "Masculin" },
                { value: "F", label: "Féminin" },
              ]}
            />
          </div>
          <Input
            label="Lieu de naissance"
            value={data.lieuNaissance}
            onChange={set("lieuNaissance")}
            error={errors.lieuNaissance}
            placeholder="Ex : Abidjan, CHU de Cocody"
            required
          />
        </div>
      </section>

      {/* ── Père ──────────────────────────────────────────────────────── */}
      <section>
        {sectionTitle("Informations du père")}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={fieldStyle}>
            <Input
              label="Prénom du père"
              value={data.prenomPere}
              onChange={set("prenomPere")}
              error={errors.prenomPere}
              placeholder="Ex : Ibrahim"
              required
            />
            <Input
              label="Nom du père"
              value={data.nomPere}
              onChange={set("nomPere")}
              error={errors.nomPere}
              placeholder="Ex : Diallo"
              required
            />
          </div>
          <Input
            label="Profession du père"
            value={data.professionPere}
            onChange={set("professionPere")}
            placeholder="Ex : Ingénieur"
          />
          <div style={fieldStyle}>
            <Input
              label="Nationalité du père"
              value={data.nationalitePere}
              onChange={set("nationalitePere")}
              placeholder="Ex : Ivoirienne"
              required
            />
            <Input
              label="Domicilié"
              value={data.residencePere}
              onChange={set("residencePere")}
              placeholder="Ex : Abidjan, Cocody"
            />
          </div>
        </div>
      </section>

      {/* ── Mère ──────────────────────────────────────────────────────── */}
      <section>
        {sectionTitle("Informations de la mère")}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={fieldStyle}>
            <Input
              label="Prénom de la mère"
              value={data.prenomMere}
              onChange={set("prenomMere")}
              error={errors.prenomMere}
              placeholder="Ex : Aminata"
              required
            />
            <Input
              label="Nom de naissance de la mère"
              value={data.nomMere}
              onChange={set("nomMere")}
              error={errors.nomMere}
              placeholder="Ex : Coulibaly"
              required
            />
          </div>
          <Input
            label="Profession de la mère"
            value={data.professionMere}
            onChange={set("professionMere")}
            placeholder="Ex : Commerçante"
          />
          <div style={fieldStyle}>
            <Input
              label="Nationalité"
              value={data.nationaliteMere}
              onChange={set("nationaliteMere")}
              placeholder="Ex : Ivoirienne"
              required
            />
            <Input
              label="Domiciliée"
              value={data.residenceMere}
              onChange={set("residenceMere")}
              placeholder="Ex : Abidjan, Yopougon"
            />
          </div>
        </div>
      </section>

      {/* ── Erreur API ────────────────────────────────────────────────── */}
      {apiError && (
        <div
          style={{
            background: "rgba(239,68,68,0.08)",
            border: "1px solid rgba(239,68,68,0.3)",
            borderRadius: "8px",
            padding: "0.875rem 1rem",
            fontSize: "0.82rem",
            color: "#b42318",
          }}
        >
          {apiError}
        </div>
      )}

      {/* ── Actions ───────────────────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          gap: "1rem",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        {uploadProgress && (
          <span
            style={{ fontSize: "0.78rem", color: "var(--db-text-faint)" }}
          >
            {uploadProgress}
          </span>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={loading}
        >
          Annuler
        </Button>
        <Button type="submit" loading={loading}>
          {loading
            ? uploadProgress || "Traitement…"
            : "Soumettre la déclaration"}
        </Button>
      </div>
    </form>
  );
}
