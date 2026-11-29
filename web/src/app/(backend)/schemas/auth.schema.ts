import { z } from "zod";
import { nameSchema } from "./base.schema";

// email e identidade vêm do Google (better-auth); só o nome pode ser alterado aqui
export const patchSchema = z
  .object({ name: nameSchema })
  .partial()
  .strict() // ERRO se houver campos extras (ex: email enviado)
  .refine((obj) => Object.keys(obj).length > 0, {
    error: "Pelo menos um campo precisa ser fornecido para atualização",
  });
