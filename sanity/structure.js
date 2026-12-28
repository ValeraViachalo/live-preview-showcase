// Studio structure: the demo page is a singleton, so instead of a list of
// documents we pin one editor pane to a fixed document ID ("demoPage").
export const structure = (S) =>
  S.list()
    .title('Content')
    .items([
      S.listItem()
        .title('Demo Page')
        .id('demoPage')
        .child(S.document().schemaType('demoPage').documentId('demoPage')),
      S.documentTypeListItem('note').title('Notes'),
    ])
