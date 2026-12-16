import type { ImageBuilder } from "../project";
import type { MediaAsset } from "../types";

/**
 * Image URLs on the CMS image CDN (cdn.sanity.io), built from the editor's
 * crop and focal point: responsive widths for the article, and the
 * approved 4:3 crop for cards, centred on the focal point. Formats are
 * negotiated by the CDN (auto=format). Nothing here needs a token: the
 * CDN only serves files that were uploaded, and only published articles
 * reach the build.
 */
const WIDTHS = [480, 768, 1024, 1440, 2048];
const CARD_WIDTHS = [400, 640, 960, 1200];

function params(asset: MediaAsset, extra: Record<string, string | number>) {
  const search = new URLSearchParams();
  if (asset.crop) search.set("rect", `${asset.crop.x},${asset.crop.y},${asset.crop.width},${asset.crop.height}`);
  for (const [key, value] of Object.entries(extra)) search.set(key, String(value));
  search.set("auto", "format");
  search.set("q", "80");
  return `${asset.url}?${search.toString()}`;
}

export const sanityImage: ImageBuilder = (asset, { alt, caption }) => {
  const width = asset.crop?.width ?? asset.width;
  const height = asset.crop?.height ?? asset.height;
  const widths = WIDTHS.filter((w) => w < width).concat(Math.min(width, 2400));
  const focal = asset.focal ?? { x: 0.5, y: 0.5 };
  const card = (w: number) =>
    params(asset, { w, h: Math.round((w * 3) / 4), fit: "crop", crop: "focalpoint", "fp-x": focal.x.toFixed(3), "fp-y": focal.y.toFixed(3) });
  return {
    src: params(asset, { w: Math.min(width, 1440) }),
    srcSet: widths.map((w) => `${params(asset, { w })} ${w}w`).join(", "),
    width,
    height,
    alt,
    caption,
    card: {
      src: card(960),
      srcSet: CARD_WIDTHS.map((w) => `${card(w)} ${w}w`).join(", "),
      width: 1200,
      height: 900,
    },
  };
};
