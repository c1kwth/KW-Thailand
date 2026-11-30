import { prisma } from "@/lib/prisma";
import { itService, itSubject } from "@/modules/it-access/server/runtime";
import { createPhotoService } from "@/modules/it-access/server/photos";
import { checkWriteOrigin, itResponse, readLimitedBody } from "@/modules/it-access/server/http-common";
const photos = createPhotoService(prisma);
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return itResponse("it.photos.add", async () => {
    const subject = await itSubject(); await itService.access(subject, "MANAGE"); checkWriteOrigin(request);
    const { id } = await context.params;
    return photos.upload(subject, id, await readLimitedBody(request, 8 * 1024 * 1024));
  });
}
