import { NextRequest, NextResponse } from "next/server";

import { blockForbiddenRequests, getUserFromRequest, returnInvalidDataErrors, validBody, zodErrorHandler } from "@/utils/api/server";
import { AllowedRoutes } from "@/types";
import { hasAnyRole, LEADERSHIP, PEOPLE_ADMINS } from "@/lib/auth/access";
import { idSchema, patchSchema } from "@/backend/schemas";
import { deleteUser, findUserById, updateUser } from "@/backend/services/users";
import { toErrorMessage } from "@/utils/api/toErrorMessage";

// Qualquer pessoa logada pode alterar/apagar a própria conta; a de outra pessoa, só o GC (ou admin).
const allowedRoles: AllowedRoutes = {
  PATCH: undefined,
  DELETE: undefined
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    // antes não havia checagem: qualquer visitante lia qualquer usuário pelo id
    const userFromRequest = await getUserFromRequest(request);
    if (userFromRequest instanceof NextResponse) {
      return userFromRequest;
    }

    const { id } = await params

    if (id !== userFromRequest.id && !hasAnyRole(userFromRequest.access, LEADERSHIP)) {
      return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
    }

    const validationResult = idSchema.safeParse(id);
    
    if (!validationResult.success) {
      return NextResponse.json(
        toErrorMessage('ID Inválido'),
        { status: 400 }
      )
    }

    const user = await findUserById(id);
    return NextResponse.json(user);
  } catch (error) {
    if (error instanceof NextResponse) {
      return error;
    }

    return zodErrorHandler(error);    
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const forbidden = await blockForbiddenRequests(request, allowedRoles.DELETE);
    if (forbidden) {
      return forbidden;
    }

    const userFromRequest = await getUserFromRequest(request);

    // se for um erro
    if (userFromRequest instanceof NextResponse) {
      return userFromRequest;
    }

    const { id } = await params;

    const validationResult = idSchema.safeParse(id);

    if (!validationResult.success) {
      return NextResponse.json(
        toErrorMessage('ID Inválido'),
        { status: 400 }
      )
    }

    if (id !== userFromRequest.id && !hasAnyRole(userFromRequest.access, PEOPLE_ADMINS)) {
      return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
    }

    const user = await deleteUser(id);
    return NextResponse.json(user);
  } catch (error) {
    if (error instanceof NextResponse) {
      return error;
    }

    return zodErrorHandler(error);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const forbidden = await blockForbiddenRequests(request, allowedRoles.PATCH);
    if (forbidden) {
      return forbidden;
    }

    const userFromRequest = await getUserFromRequest(request);

    // se for um erro
    if (userFromRequest instanceof NextResponse) {
      return userFromRequest;
    }

    const { id } = await params;

    const idValidationResult = idSchema.safeParse(id);

    if (!idValidationResult.success) {
      return NextResponse.json(
        toErrorMessage('ID Inválido'),
        { status: 400 }
      )
    }

    if (id !== userFromRequest.id && !hasAnyRole(userFromRequest.access, PEOPLE_ADMINS)) {
      return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
    }

    const body = await validBody(request);
    const validationResult = patchSchema.safeParse(body);

    if (!validationResult.success) {
      return returnInvalidDataErrors(validationResult.error);
    }
    
    const user = await updateUser(id, validationResult.data);
    return NextResponse.json(user);
  } catch (error) {
    if (error instanceof NextResponse) {
      return error;
    }

    return zodErrorHandler(error);
  }
}