"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface PieceItem {
  type: "image" | "pdf";
}

interface PhotoGalleryProps {
  declarationId: string;
  items: PieceItem[];
  /** « agent » (officier/admin, par défaut) ou « citoyen » : adapte les textes. */
  audience?: "agent" | "citoyen";
}

const src = (id: string, i: number) => `/api/declarations/${id}/photos/${i}`;

/**
 * Pièces justificatives d'une déclaration (certificat médical, etc.).
 * Miniatures cliquables → visionneuse plein écran avec navigation clavier.
 * Les fichiers sont servis par une route protégée par l'authentification.
 */
export default function PhotoGallery({
  declarationId,
  items,
  audience = "agent",
}: PhotoGalleryProps) {
  const [open, setOpen] = useState<number | null>(null);
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setOpen(null);
    triggerRef.current?.focus();
  }, []);

  const go = useCallback(
    (delta: number) =>
      setOpen((cur) =>
        cur === null ? cur : (cur + delta + items.length) % items.length,
      ),
    [items.length],
  );

  useEffect(() => {
    if (open === null) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close, go]);

  if (items.length === 0) {
    return (
      <div
        style={{
          padding: "1rem 1.1rem",
          borderRadius: "8px",
          border: "1px dashed var(--db-border-strong)",
          background: "var(--db-surface-2)",
          color: "var(--db-text-soft)",
          fontSize: "0.88rem",
          lineHeight: 1.5,
        }}
      >
        <strong style={{ color: "var(--db-text)" }}>
          Aucune pièce jointe.
        </strong>{" "}
        {audience === "citoyen"
          ? "Aucun document n'a été joint à cette déclaration."
          : "Cette déclaration a été déposée sans photo du certificat médical (elle est probablement antérieure à l'ajout de cette étape). Vous pouvez demander au citoyen de la compléter avant de la valider."}
      </div>
    );
  }

  const current = open !== null ? items[open] : null;

  return (
    <>
      <p
        style={{
          margin: "0 0 0.85rem",
          fontSize: "0.85rem",
          color: "var(--db-text-soft)",
          lineHeight: 1.5,
        }}
      >
        {audience === "citoyen"
          ? "Voici les documents que vous avez joints à votre déclaration. L'officier d'état civil s'appuie sur eux pour la vérifier. "
          : "Vérifiez que les informations déclarées (noms, date et lieu de naissance, parents) correspondent aux documents fournis par le citoyen. "}
        <strong style={{ color: "var(--db-text)" }}>
          {items.length} pièce{items.length > 1 ? "s" : ""} jointe
          {items.length > 1 ? "s" : ""}.
        </strong>
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
          gap: "0.75rem",
        }}
      >
        {items.map((it, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Agrandir la pièce ${i + 1} sur ${items.length}`}
            onClick={(e) => {
              triggerRef.current = e.currentTarget;
              setOpen(i);
            }}
            style={{
              position: "relative",
              aspectRatio: "4 / 3",
              padding: 0,
              borderRadius: "8px",
              overflow: "hidden",
              border: "1px solid var(--db-border-strong)",
              background: "var(--db-surface-2)",
              cursor: "zoom-in",
            }}
          >
            {it.type === "image" && !failed[i] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src(declarationId, i)}
                alt={`Pièce justificative ${i + 1}`}
                loading="lazy"
                onError={() => setFailed((f) => ({ ...f, [i]: true }))}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            ) : (
              <span
                style={{
                  display: "flex",
                  height: "100%",
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "column",
                  gap: "0.35rem",
                  color: "var(--db-text-soft)",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                }}
              >
                {it.type === "pdf" ? "Document PDF" : "Aperçu indisponible"}
                <span style={{ fontWeight: 400, fontSize: "0.78rem" }}>
                  Cliquer pour ouvrir
                </span>
              </span>
            )}
            <span
              style={{
                position: "absolute",
                left: 8,
                bottom: 8,
                padding: "0.1rem 0.5rem",
                borderRadius: "6px",
                background: "rgba(16,36,28,0.78)",
                color: "#fff",
                fontSize: "0.75rem",
                fontWeight: 600,
              }}
            >
              {i + 1}/{items.length}
            </span>
          </button>
        ))}
      </div>

      {open !== null &&
        current &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Pièce justificative ${open + 1} sur ${items.length}`}
            onClick={(e) => {
              if (e.target === e.currentTarget) close();
            }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 300,
              background: "rgba(6,14,10,0.985)",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                zIndex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.75rem",
                padding: "0.75rem 1rem",
                color: "#fff",
                fontSize: "0.9rem",
              }}
            >
              <span style={{ fontWeight: 600 }}>
                Pièce {open + 1} sur {items.length}
              </span>
              <span style={{ display: "flex", gap: "0.5rem" }}>
                <a
                  href={src(declarationId, open)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={btn}
                >
                  Ouvrir dans un onglet
                </a>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={close}
                  style={btn}
                >
                  Fermer
                </button>
              </span>
            </div>

            <div
              className="lb-stage"
              onClick={(e) => {
                if (e.target === e.currentTarget) close();
              }}
            >
              {items.length > 1 && (
                <button
                  type="button"
                  aria-label="Pièce précédente"
                  onClick={() => go(-1)}
                  style={{ ...nav, left: 8 }}
                >
                  ‹
                </button>
              )}
              {current.type === "pdf" ? (
                <iframe
                  className="lb-media"
                  title={`Document ${open + 1}`}
                  src={src(declarationId, open)}
                  style={{ border: 0 }}
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="lb-media"
                  src={src(declarationId, open)}
                  alt={`Pièce justificative ${open + 1}`}
                />
              )}
              {items.length > 1 && (
                <button
                  type="button"
                  aria-label="Pièce suivante"
                  onClick={() => go(1)}
                  style={{ ...nav, right: 8 }}
                >
                  ›
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

const btn: React.CSSProperties = {
  minHeight: 40,
  padding: "0.5rem 0.9rem",
  borderRadius: 8,
  border: "1px solid rgba(255,255,255,0.35)",
  background: "rgba(255,255,255,0.12)",
  color: "#fff",
  fontSize: "0.85rem",
  fontWeight: 600,
  textDecoration: "none",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const nav: React.CSSProperties = {
  position: "absolute",
  top: "50%",
  transform: "translateY(-50%)",
  width: 44,
  height: 44,
  borderRadius: "50%",
  border: "1px solid rgba(255,255,255,0.35)",
  background: "rgba(255,255,255,0.14)",
  color: "#fff",
  fontSize: "1.6rem",
  lineHeight: 1,
  cursor: "pointer",
};
