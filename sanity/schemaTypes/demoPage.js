import {defineType, defineField, defineArrayMember} from 'sanity'

/**
 * The single page of the demo. One singleton document drives the whole
 * front-end page: title, subtitle, a rich-text block, a masonry gallery
 * and the footer — so every live-preview interaction can be tested from
 * one place.
 */
export const demoPage = defineType({
  name: 'demoPage',
  title: 'Demo Page',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'subtitle',
      title: 'Subtitle',
      type: 'string',
    }),
    defineField({
      name: 'text',
      title: 'Text',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'block',
          styles: [{title: 'Normal', value: 'normal'}],
          lists: [],
          marks: {
            decorators: [
              {title: 'Bold', value: 'strong'},
              {title: 'Italic', value: 'em'},
            ],
            annotations: [
              {
                name: 'link',
                type: 'object',
                title: 'Link',
                fields: [
                  defineField({name: 'href', title: 'URL', type: 'url'}),
                ],
              },
            ],
          },
        }),
      ],
    }),
    defineField({
      name: 'gallery',
      title: 'Masonry gallery',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'galleryItem',
          title: 'Gallery item',
          type: 'object',
          fields: [
            defineField({
              name: 'image',
              title: 'Image',
              type: 'image',
              options: {hotspot: true},
            }),
            defineField({name: 'name', title: 'Name', type: 'string'}),
            defineField({name: 'caption', title: 'Caption', type: 'text', rows: 2}),
          ],
          preview: {
            select: {title: 'name', media: 'image'},
          },
        }),
      ],
    }),
    defineField({
      name: 'footer',
      title: 'Footer',
      type: 'object',
      fields: [
        defineField({name: 'title', title: 'Title', type: 'string'}),
        defineField({name: 'description', title: 'Description', type: 'text', rows: 2}),
        defineField({name: 'address', title: 'Address', type: 'text', rows: 2}),
        defineField({name: 'email', title: 'Email', type: 'string'}),
        defineField({
          name: 'links',
          title: 'Links',
          type: 'array',
          of: [
            defineArrayMember({
              name: 'footerLink',
              title: 'Link',
              type: 'object',
              fields: [
                defineField({name: 'title', title: 'Title', type: 'string'}),
                defineField({name: 'href', title: 'URL', type: 'string'}),
              ],
            }),
          ],
        }),
      ],
    }),
  ],
  preview: {
    prepare: () => ({title: 'Demo Page'}),
  },
})
