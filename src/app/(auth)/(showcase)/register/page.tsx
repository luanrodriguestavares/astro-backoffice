import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AuthToast } from '@/components/auth/auth-toast';
import { GoogleLoginButton } from '@/components/auth/google-login-button';
import { RegisterForm } from '@/components/auth/register-form';
import { getInvitationPreview } from '@/lib/auth/invitation';
import { referralPreview } from '@/lib/partners/referral';

export const metadata: Metadata = { title: 'Criar conta' };

export default async function RegisterPage({
    searchParams,
}: {
    searchParams: Promise<{ error?: string; invite?: string; ref?: string }>;
}) {
    const { error, invite, ref } = await searchParams;
    const referral = invite ? undefined : await referralPreview(ref);
    const invitation = invite ? await getInvitationPreview(invite) : undefined;
    if (invite && invitation === undefined)
        redirect(`/invitation?token=${encodeURIComponent(invite)}`);
    const loginQuery = new URLSearchParams();
    if (invite) loginQuery.set('invite', invite);
    if (!invite && ref) loginQuery.set('ref', ref);
    return (
        <>
            <AuthToast message={error} />
            <header className="text-center">
                <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#13703f]">
                    Comece no Astro
                </p>
                <h1 className="auth-display mt-3 text-[26px] leading-tight tracking-[-.04em] text-[#141414] sm:text-[28px]">
                    {invitation ? `Entre em ${invitation.organizationName}` : 'Crie sua conta'}
                </h1>
                <p className="mt-1 text-[13.5px] text-[#6a6e73]">
                    {invitation
                        ? 'Sua conta não precisa de uma organização própria.'
                        : 'Três passos para preparar sua operação.'}
                </p>
            </header>
            <RegisterForm
                invitation={invitation ? { ...invitation, token: invite! } : undefined}
                referral={referral}
            />
            <div className="my-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[.12em] text-[#9a9ea3]">
                <span className="h-px flex-1 bg-[#e6e8eb]" />
                ou continue com o Google
                <span className="h-px flex-1 bg-[#e6e8eb]" />
            </div>
            <GoogleLoginButton
                invitationToken={invite}
                referralCode={referral?.valid ? referral.code : undefined}
                referralInputId={invite ? undefined : 'referral-code'}
            />
            <p className="mx-auto mt-2 max-w-sm text-center text-[10.5px] leading-4 text-[#858a8f]">
                Ao continuar, você concorda com os Termos de Uso e a Política de Privacidade.
            </p>
            <p
                style={{ animationDelay: '220ms' }}
                className="auth-swap mt-5 text-center text-[13px] text-[#6a6e73]"
            >
                Já tem uma conta?{' '}
                <Link
                    href={`/login${loginQuery.size > 0 ? `?${loginQuery.toString()}` : ''}`}
                    className="auth-link"
                >
                    Entrar
                </Link>
            </p>
        </>
    );
}
