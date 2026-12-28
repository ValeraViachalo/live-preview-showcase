import Image from "next/image";
import Link from "next/link";
import { stegaClean } from "next-sanity";

import RichText from "@/components/RichText/RichText";
import { editAttribute } from "@/lib/sanity/editProjection";

import "./NotePage.scss";

export default function NotePage({ data }) {
  const { title, summary, text, cover, coverEdit } = data;

  return (
    <main className="note-page container">
      <Link href="/" className="to-underline-link">
        ← Back
      </Link>
      {title && <h1 className="note-page__title">{title}</h1>}
      {summary && <p className="note-page__summary">{summary}</p>}

      {cover?.url && (
        <div
          className="note-page__cover"
          style={{ aspectRatio: `${cover.width} / ${cover.height}` }}
          {...editAttribute(coverEdit)}
        >
          <Image
            src={cover.url}
            alt={stegaClean(title) || ""}
            fill
            sizes="(max-width: 766px) 100vw, 50vw"
            placeholder={cover.placeholder ? "blur" : undefined}
            blurDataURL={cover.placeholder || undefined}
          />
        </div>
      )}

      {text && (
        <div className="note-page__text text-block">
          <RichText value={text} />
        </div>
      )}
    </main>
  );
}
