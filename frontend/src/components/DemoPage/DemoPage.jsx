"use client";
import React, { useEffect, useRef } from "react";
import Image from "next/image";
import { PortableText } from "@portabletext/react";

import { initMasonryGrid } from "@/lib/masonry";

import "./DemoPage.scss";

const portableTextComponents = {
  marks: {
    link: ({ value, children }) => {
      const href = value?.href || "";
      const isExternal = /^https?:\/\//.test(href);
      return (
        <a
          href={href}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
        >
          {children}
        </a>
      );
    },
  },
};

const GalleryItem = ({ item }) => (
  <div className="demo-gallery__item">
    {item?.image?.url && (
      <span
        className="demo-gallery__image"
        style={{ aspectRatio: `${item.image.width} / ${item.image.height}` }}
      >
        <Image
          src={item.image.url}
          alt={item?.name || ""}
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

export default function DemoPage({ data }) {
  const gallery = (data?.gallery || []).filter(Boolean);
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
            <PortableText
              value={data.text}
              components={portableTextComponents}
            />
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
