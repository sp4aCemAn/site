import Image, { ImageProps, StaticImageData } from 'next/image';
import { getPublicPath } from '@/utils/paths';

interface PublicImageProps extends Omit<ImageProps, 'src'> {
  src: string | StaticImageData;
}

export const PublicImage = ({ src, alt = "", ...props }: PublicImageProps) => {
  // If src is StaticImageData (local import), Next.js handles the path automatically.
  // If src is a string, we apply the getPublicPath logic.
  const finalSrc = typeof src === 'string' ? getPublicPath(src) : src;
  // getPublicPath returns '' for rejected paths; render nothing instead of
  // handing next/image an invalid src.
  if (finalSrc === '') return null;

  return (
    <Image
      src={finalSrc}
      alt={alt}
      {...props}
    />
  );
};
