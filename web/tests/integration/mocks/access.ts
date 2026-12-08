import { NextRequest } from "next/server";
import type { Access } from "@/lib/auth/access";
import { setCurrentAccess } from "./auth";

export const as = (roles: Access["roles"], isAdmin = false) =>
  setCurrentAccess({ memberId: "m", isAdmin, cycleId: "c", roles });
export const loggedOut = () => setCurrentAccess(null);

export const ID = "6f1c2b8e-3a4d-4e5f-9a7b-1c2d3e4f5a6b";

export const req = (path: string, method = "GET", body?: unknown) =>
  new NextRequest(`http://localhost:3000/api/${path}`, {
    method,
    ...(body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}),
  });

export const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) });
