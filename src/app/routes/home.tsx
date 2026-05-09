export function HomePage() {
  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="space-y-3 text-center">
        <h1 className="font-semibold text-[#E1E3E1] text-[32px] leading-tight tracking-tight">
          FM ValueScout
        </h1>
        <p className="text-[#B9CBB9] text-base">
          Import a CSV file to get started.
        </p>
      </div>
    </div>
  );
}

export const Component = HomePage;
