import { forwardRef, type CSSProperties, type ImgHTMLAttributes } from "react";

export type ImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string | { src: string };
  alt: string;
  width?: number | string;
  height?: number | string;
  fill?: boolean;
  priority?: boolean;
  quality?: number;
  unoptimized?: boolean;
  placeholder?: string;
  blurDataURL?: string;
  onLoadingComplete?: (img: HTMLImageElement) => void;
};

const Image = forwardRef<HTMLImageElement, ImageProps>(function KernelImage(
  {
    src,
    alt,
    width,
    height,
    fill,
    priority,
    quality: _quality,
    unoptimized: _unoptimized,
    placeholder: _placeholder,
    blurDataURL: _blurDataURL,
    onLoadingComplete,
    onLoad,
    style,
    ...rest
  },
  ref,
) {
  const resolvedSrc = typeof src === "string" ? src : src.src;
  const fillStyle: CSSProperties | undefined = fill
    ? {
        position: "absolute",
        height: "100%",
        width: "100%",
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
      }
    : undefined;

  return (
    <img
      ref={ref}
      src={resolvedSrc}
      alt={alt}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      loading={priority ? "eager" : rest.loading ?? "lazy"}
      decoding="async"
      style={{ ...fillStyle, ...style }}
      onLoad={(e) => {
        onLoad?.(e);
        onLoadingComplete?.(e.currentTarget);
      }}
      {...rest}
    />
  );
});

export default Image;
