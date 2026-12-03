import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { LangProvider } from "@/lib/i18n";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

const inter = Inter({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-inter" });
// Шрифт для названия сайта: геометричный, плотный, хорошо читается и в кириллице, и в латинице
const manrope = Manrope({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "Fair Bazar — цена честная?",
  description: "Мониторинг справедливых цен на топливо, зерно, удобрения и металлы на товарной бирже Узбекистана.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${inter.variable} ${manrope.variable}`}>
      <body className="min-h-screen flex flex-col">
        <LangProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </LangProvider>
      </body>
    </html>
  );
}
