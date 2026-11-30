import GoogleAuthButton from '@/components/auth/GoogleLoginButton';

function LoginPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 p-8">
      <h1 className="font-bold text-4xl text-center">Cadência Outbound</h1>
      <p className="text-gray-500">Entre com seu e-mail @polijunior.com.br</p>
      <div className="w-full max-w-[360px]">
        <GoogleAuthButton text="Entrar com Google" />
      </div>
    </main>
  );
}

export default LoginPage;
