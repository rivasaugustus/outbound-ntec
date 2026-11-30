import { getAllowedEmailDomain } from "@/lib/auth/allowed-domain";
import { PessoasScreen } from "./_components";

// Server wrapper: the e-mail domain rule comes from the server env (ALLOWED_EMAIL_DOMAIN).
export default function PessoasPage() {
  return <PessoasScreen domain={getAllowedEmailDomain()} />;
}
