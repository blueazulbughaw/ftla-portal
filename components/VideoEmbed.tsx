import { videoEmbed } from "@/lib/video";

/** A responsive 16:9 player for a YouTube, Vimeo or Loom link. Other links show as a plain link. */
export default function VideoEmbed({ url, title = "Video" }: { url: string; title?: string }) {
  const src = videoEmbed(url);
  if (!src) return <p><a href={url} target="_blank" rel="noopener">Watch the video ↗</a></p>;
  return (
    <div className="video-embed">
      <iframe src={src} title={title} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
    </div>
  );
}
