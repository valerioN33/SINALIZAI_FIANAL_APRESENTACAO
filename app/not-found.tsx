import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#1E40AF] px-4 text-white text-center">
      <h1 className="text-4xl font-bold mb-4">Página não encontrada</h1>
      <p className="text-slate-300 mb-8 max-w-md">
        A página que você está procurando não existe ou foi removida.
      </p>
      <Link
        href="/"
        className="inline-flex items-center justify-center rounded-xl bg-[#22C55E] px-6 py-3 font-semibold text-[#1E40AF] shadow-lg hover:bg-[#1eb355] transition-colors"
      >
        Voltar para a Página Inicial
      </Link>
    </div>
  );
}
