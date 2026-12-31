import { useState } from 'react';

export const BRAND_LOGO_URL =
  '/assets/aistudio/file_00000000f1c892118f9d1be7fea2c2bc_d193e980.png';

interface BrandEmblemProps {
  className?: string;
  padded?: boolean;
}

export function BrandEmblem({ className = 'w-20 h-20', padded = true }: BrandEmblemProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} rounded-xl bg-white border border-[#D4E0D7] flex items-center justify-center font-display font-extrabold text-[#194A78] text-base select-none`}
        aria-label="DUKA SALVIUS"
      >
        DS
      </div>
    );
  }

  return (
    <div
      className={`${className} rounded-xl bg-white overflow-hidden flex items-center justify-center shadow-sm border border-white/80 ${
        padded ? 'p-1' : ''
      }`}
    >
      <img
        src={BRAND_LOGO_URL}
        alt="DUKA SALVIUS — Bei Bora, Maisha Bora"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}
