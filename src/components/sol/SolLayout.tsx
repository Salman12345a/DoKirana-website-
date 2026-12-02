import SolSidebar from "./SolSidebar";

interface SolLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

const SolLayout = ({ children, title, subtitle }: SolLayoutProps) => {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <SolSidebar />
      <main className="flex-1 flex flex-col min-h-screen overflow-auto">
        <header className="bg-white border-b border-gray-200 px-8 py-5 sticky top-0 z-10">
          <h1 className="text-xl font-bold text-gray-900">{title}</h1>
          {subtitle && <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>}
        </header>
        <div className="flex-1 px-8 py-6">{children}</div>
      </main>
    </div>
  );
};

export default SolLayout;
