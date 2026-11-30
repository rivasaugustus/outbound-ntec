import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { idSchema, updateContactSchema } from "@/backend/schemas";
import { getContactDetail, updateContact } from "@/backend/services/contacts";
import { actorOf } from "../_actor";

type Ctx = { params: Promise<{ id: string }> }; // id = approach id

export async function GET(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, undefined, async () => getContactDetail(idSchema.parse((await params).id), await actorOf(request)));
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, undefined, async () => {
    const id = idSchema.parse((await params).id);
    return updateContact(id, await parseBody(request, updateContactSchema), await actorOf(request));
  });
}
