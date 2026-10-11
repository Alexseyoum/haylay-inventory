import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/** Thumbnail of an item picture, with a placeholder when there is none. */
export function ItemImage({ src, alt, size = 40, className }: { src: string | null; alt: string; size?: number; className?: string }) {
  const style = { width: size, height: size };
  if (!src) {
    return (
      <div className={cn("flex shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground", className)} style={style} aria-label="No picture">
        <ImageOff className="size-4" aria-hidden />
      </div>
    );
  }
  return <Image src={src} alt={alt} width={size} height={size} unoptimized className={cn("shrink-0 rounded-md bg-muted object-cover", className)} style={style} />;
}
