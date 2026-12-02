import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Comanda ERP",
  description: "Gestão completa para restaurantes: pedidos, caixa, estoque e financeiro.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">{children}</body>
    </html>
  );
}
