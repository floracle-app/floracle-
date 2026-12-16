import { Directory, File, Paths } from "expo-file-system";

// Copies the cropped plant photo out of the temporary cache into the app's own folder,
// so it is still there after the app restarts. Falls back to the cache copy if that fails.
export function keepPlantPhoto(uri: string): string {
  try {
    const dir = new Directory(Paths.document, "plant-photos");
    dir.create({ intermediates: true, idempotent: true });
    const dest = new File(dir, `plant-${Date.now()}.jpg`);
    new File(uri).copy(dest);
    return dest.uri;
  } catch {
    return uri;
  }
}
