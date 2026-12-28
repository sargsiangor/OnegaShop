import type { Metadata, Viewport } from "next";
import {
  Cormorant_Garamond,
  Plus_Jakarta_Sans,
  Noto_Serif_Armenian,
  Noto_Sans_Armenian,
} from "next/font/google";
import "./globals.css";
import Header from "@/components/Header/Header";
import { AuthProvider } from "@/context/AuthContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { CategoriesProvider } from "@/context/CategoriesContext";
import { CartProvider } from "@/context/CartContext";
import { ThemeProvider } from "@/context/ThemeContext";
import {
  LoginModalWrapper,
  FavoritesDrawerWrapper,
  StorefrontAnnieWrapper,
} from "./ClientWrappers";
import CartDrawer from "@/components/CartDrawer/CartDrawer";
import Footer from "@/components/Footer/Footer";
import AnalyticsTracker from "@/components/AnalyticsTracker";

const displaySerif = Cormorant_Garamond({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const armSerif = Noto_Serif_Armenian({
  subsets: ["armenian"],
  weight: ["400", "600", "700"],
  variable: "--font-display-arm",
  display: "swap",
});

const bodySans = Plus_Jakarta_Sans({
  subsets: ["latin", "cyrillic-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const armSans = Noto_Sans_Armenian({
  subsets: ["armenian"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body-arm",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Onega Cosmetics",
  description: "Curated luxury cosmetics — skincare, makeup, and fragrance.",
  icons: {
    icon: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="hy"
      className={`${displaySerif.variable} ${armSerif.variable} ${bodySans.variable} ${armSans.variable}`}
    >
      <body>
        {/* Site-wide ambient luminous glow backdrop for glassmorphism refraction */}
        <div className="ambient-glow-backdrop" aria-hidden="true">
          <div className="ambient-glow-orb ambient-glow-orb-1" />
          <div className="ambient-glow-orb ambient-glow-orb-2" />
          <div className="ambient-glow-orb ambient-glow-orb-3" />
        </div>

        <LanguageProvider>
          <ThemeProvider>
            <AnalyticsTracker />
            <CategoriesProvider>
              <AuthProvider>
                <CartProvider>
                  <Header />
                  <main>{children}</main>
                  <Footer />
                  <LoginModalWrapper />
                  <FavoritesDrawerWrapper />
                  <CartDrawer />
                  <StorefrontAnnieWrapper />
                </CartProvider>
              </AuthProvider>
            </CategoriesProvider>
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
