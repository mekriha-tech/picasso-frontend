// Cards and thumbnails use the 800px preview when the API has one (null for external-URL images,
// absent until picasso-backend#60 is deployed), else the full image.
export const cardImage = (artwork) => artwork.primary_preview_url || artwork.primary_image_url;
