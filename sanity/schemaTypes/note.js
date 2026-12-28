import {defineField, defineType} from 'sanity'
import {richTextField} from './richText'

/**
 * A page with an address of its own (/notes/<slug>), also shown as a card on
 * the demo page. It exists to show what one page cannot: moving between pages
 * inside the preview while the Studio follows to the right document.
 */
export const note = defineType({
  name: 'note',
  title: 'Note',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      options: {source: 'title'},
      validation: (rule) => rule.required(),
    }),
    defineField({name: 'summary', title: 'Summary', type: 'text', rows: 2}),
    defineField({name: 'cover', title: 'Cover', type: 'image', options: {hotspot: true}}),
    richTextField,
  ],
  preview: {
    select: {title: 'title', subtitle: 'slug.current', media: 'cover'},
  },
})
