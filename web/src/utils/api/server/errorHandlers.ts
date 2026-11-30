import { ZodError } from "zod";
import { NextResponse } from "next/server";
import { toErrorMessage } from "../toErrorMessage";
import { ApiError, dbErrorResponse } from "./apiError";

export function returnInvalidDataErrors(error: ZodError) {
  const errors = error.issues.map(err => ({
    campo: err.path.join('.'),
    message: err.message
  }))
  
  return NextResponse.json(
    toErrorMessage(errors[0].message, errors),
    { status: 400 }
  )
}

export function zodErrorHandler(error: any) {
  if (error instanceof ZodError) {
    const errors = error.issues.map(err => ({
      campo: err.path.join('.'),
      message: err.message
    }))

    return NextResponse.json(
      toErrorMessage(errors[0].message, errors),
      { status: 400 }
    );
  }
    
  if (error instanceof ApiError) {
    return NextResponse.json(toErrorMessage(error.message), { status: error.status });
  }

  const dbResponse = dbErrorResponse(error);
  if (dbResponse) {
    return dbResponse;
  }

  // erro inesperado: registra no log do servidor (antes era engolido sem rastro)
  console.error("[api] erro inesperado:", error);

  return NextResponse.json(
    toErrorMessage('Erro Interno do Servidor'),
    { status: 500 }
  );
}