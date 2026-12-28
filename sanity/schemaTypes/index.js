import {demoPage} from './demoPage'
import {note} from './note'

export const schemaTypes = [demoPage, note]

// Types that must exist exactly once — Studio structure pins them to a fixed
// document ID and the config below hides "create new" templates for them.
export const singletonTypes = ['demoPage']
