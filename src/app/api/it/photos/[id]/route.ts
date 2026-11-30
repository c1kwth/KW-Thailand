import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { itSubject } from "@/modules/it-access/server/runtime";
import { createPhotoService } from "@/modules/it-access/server/photos";
import { itResponse } from "@/modules/it-access/server/http-common";
const photos = createPhotoService(prisma);
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  return itResponse("it.photos.read", async () => {
    const { id } = await context.params;
    const bytes = await photos.download(await itSubject(), id);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/webp", "Content-Disposition": "inline", "Content-Security-Policy": "default-src 'none'" } });
  });
}
