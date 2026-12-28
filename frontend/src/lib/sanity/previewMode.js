// The env switch that separates the two deployments of the same codebase:
//
//   NEXT_PUBLIC_MODE=preview-mode  → live-preview build (draft mode routes
//                                    active, live fetches, visual editing)
//   anything else                  → plain production build (published content
//                                    only, CDN-cached, no preview machinery)
export const PREVIEW_MODE = "preview-mode";

export const isPreviewMode = () => process.env.NEXT_PUBLIC_MODE === PREVIEW_MODE;
