import {defineArrayMember, defineField} from 'sanity'

// The rich-text field shared by the demo page and the notes: paragraphs with
// bold, italic and links.
export const richTextField = defineField({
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
            fields: [defineField({name: 'href', title: 'URL', type: 'url'})],
          },
        ],
      },
    }),
  ],
})
