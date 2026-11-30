import { redirect } from "next/navigation";

// The proxy already sends "/" to /inicio, /aguardando or /login; this is the fallback.
export default function Root() {
  redirect("/inicio");
}
