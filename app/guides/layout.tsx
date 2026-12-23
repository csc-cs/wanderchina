import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

export default function GuidesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      {/* pt-16 = 4rem = HEADER_HEIGHT_PX, clears the fixed header */}
      <main className="pt-16">{children}</main>
      <Footer />
    </>
  );
}
