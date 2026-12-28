"use client";
import React, { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { stegaClean } from "next-sanity";

import RichText from "@/components/RichText/RichText";
import { initMasonryGrid } from "@/lib/masonry";
import { editAttribute } from "@/lib/sanity/editProjection";

import "./DemoPage.scss";

const GalleryItem = ({ item }) => (
  <div className="demo-gallery__item">
    {item?.image?.url && (
      <span
        className="demo-gallery__image"
        style={{ aspectRatio: `${item.image.width} / ${item.image.height}` }}
        {...editAttribute(item.imageEdit)}
      >
        <Image
          src={item.image.url}
          // Clean: a pointer in the alt would make a click on the photo open
          // the name instead of the image
          alt={stegaClean(item?.name) || ""}
          fill
          sizes="(max-width: 766px) 100vw, 33vw"
          placeholder={item.image.placeholder ? "blur" : undefined}
          blurDataURL={item.image.placeholder || undefined}
        />
      </span>
    )}
    {item?.name && <p className="demo-gallery__name">{item.name}</p>}
    {item?.caption && (
      <p className="demo-gallery__caption shadow">{item.caption}</p>
    )}
  </div>
);

const NoteCard = ({ note }) => (
  <Link href={`/notes/${note.slug}`} className="demo-notes__card">
    {note.cover?.url && (
      <span className="demo-notes__cover">
        <Image
          src={note.cover.url}
          alt=""
          fill
          sizes="(max-width: 766px) 100vw, 33vw"
          placeholder={note.cover.placeholder ? "blur" : undefined}
          blurDataURL={note.cover.placeholder || undefined}
        />
      </span>
    )}
    <h3 className="demo-notes__title">{note.title}</h3>
    {note.summary && <p className="shadow">{note.summary}</p>}
  </Link>
);

export default function DemoPage({ data }) {
  const gallery = (data?.gallery || []).filter(Boolean);
  const notes = (data?.notes || []).filter(Boolean);
  const footer = data?.footer;
  const gridRef = useRef(null);

  // NESSE masonry: absolute-positions the children into the shortest column,
  // driven by the --masonry-* CSS vars on the container (see DemoPage.scss).
  // Re-runs on `data` so live-preview edits (new items, longer captions)
  // trigger a fresh layout pass.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || gallery.length === 0) return;
    initMasonryGrid(grid);
    return () => grid._masonry?.destroy();
  }, [data, gallery.length]);

  return (
    <>
      <main className="demo-page container">
        {data?.title && <h1 className="demo-page__title">{data.title}</h1>}
        {data?.subtitle && (
          <h2 className="demo-page__subtitle">{data.subtitle}</h2>
        )}

        {data?.text && (
          <div className="demo-page__text text-block">
            <RichText value={data.text} />
          </div>
        )}

        {gallery.length > 0 && (
          <section className="demo-page__section">
            <div ref={gridRef} className="demo-gallery">
              {gallery.map((item) => (
                <GalleryItem key={item._key} item={item} />
              ))}
            </div>
          </section>
        )}

        {notes.length > 0 && (
          <section className="demo-page__section">
            <h2>{data.notesTitle}</h2>
            <div className="demo-notes">
              {notes.map((note) => (
                <NoteCard key={note._id} note={note} />
              ))}
            </div>
          </section>
        )}
      </main>

      {footer && (
        <footer className="demo-footer container">
          <div className="demo-footer__section">
            {footer.title && <p>{footer.title}</p>}
            {footer.description && <p>{footer.description}</p>}
          </div>
          {footer.address && (
            <div className="demo-footer__section">
              <p>{footer.address}</p>
            </div>
          )}
          {footer.email && (
            <div className="demo-footer__section">
              <a href={`mailto:${footer.email}`} className="to-underline-link">
                {footer.email}
              </a>
            </div>
          )}
          {footer.links?.length > 0 && (
            <div className="demo-footer__section demo-footer__links">
              {footer.links.map((link) => (
                <a
                  key={link._key}
                  href={link.href || "#"}
                  className="to-underline-link"
                >
                  {link.title}
                </a>
              ))}
            </div>
          )}
        </footer>
      )}
    </>
  );
}
