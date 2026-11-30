'use client'
import GoogleAuthButton from '@/components/auth/GoogleLoginButton';

function AdminForm() {
  return (
    <>
      <h2 className='text-[40px] font-bold'>Entre na sua conta</h2>
      <div className="w-[360px]">
        <GoogleAuthButton text="Entrar com Google" callbackUrl="/admin/dashboard" />
      </div>
    </>
  );
}

export default AdminForm;
