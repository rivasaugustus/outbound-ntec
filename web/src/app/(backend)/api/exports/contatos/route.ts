import { NextRequest } from "next/server";

import { contactsCsv } from "@/backend/services/exports";
import { csvRoute } from "../_csv";

export const maxDuration = 60;

// Every approach (person × cycle) with its contact, touches, reply and AT, as CSV (backup).
export async function GET(request: NextRequest) {
  return csvRoute(request, "contatos.csv", contactsCsv);
}
