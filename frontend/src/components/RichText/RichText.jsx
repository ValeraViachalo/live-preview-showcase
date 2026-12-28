import { PortableText } from "@portabletext/react";

const components = {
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

export default function RichText({ value }) {
  return <PortableText value={value} components={components} />;
}
