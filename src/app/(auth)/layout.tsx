import { Manrope, Sora } from 'next/font/google';
import type { Metadata } from 'next';

export const metadata: Metadata = {
    robots: {
        index: false,
        follow: false,
        googleBot: {
            index: false,
            follow: false,
            noimageindex: true,
        },
    },
};

// Mesmas fontes da landing: títulos em Sora e textos em Manrope.
const display = Sora({
    subsets: ['latin'],
    weight: ['600', '700', '800'],
    variable: '--font-auth-display',
});
const text = Manrope({ subsets: ['latin'], variable: '--font-auth-text' });

export default function AuthLayout({ children }: { children: React.ReactNode }) {
    return (
        <main
            className={`astro-light-scope auth-typography min-h-screen bg-background ${display.variable} ${text.variable}`}
        >
            {children}
        </main>
    );
}
