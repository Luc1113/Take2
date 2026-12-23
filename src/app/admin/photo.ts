/** Shrinks a chosen photo until it is small enough to keep in the database. */
export async function shrinkPhoto(file: File, longestSide: number, maxCharacters: number): Promise<string> {
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(file);
  } catch {
    throw new Error("That photo couldn't be opened. Try a JPG or PNG.");
  }
  for (const scale of [1, 0.8, 0.6, 0.4]) {
    const ratio = Math.min(1, longestSide / Math.max(picture.width, picture.height)) * scale;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * ratio);
    canvas.height = Math.round(picture.height * ratio);
    canvas.getContext("2d")?.drawImage(picture, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.68]) {
      // Browsers that can't write WebP return a PNG instead, so fall back to JPEG.
      const webp = canvas.toDataURL("image/webp", quality);
      const data = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
      if (data.length <= maxCharacters) return data;
    }
  }
  throw new Error("That photo is too large. Try a smaller one.");
}
