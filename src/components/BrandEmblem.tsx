import { useState } from 'react';

export const BRAND_LOGO_URL =
  '/assets/aistudio/file_00000000f1c892118f9d1be7fea2c2bc_d193e980.png';

interface BrandEmblemProps {
  className?: string;
}

export function BrandEmblem({ className = 'w-12 h-12' }: BrandEmblemProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} rounded-xl bg-white text-[#194A78] font-display font-extrabold flex items-center justify-center text-sm shadow-xs border border-[#CBD8CE] shrink-0`}
        aria-label="DUKA SALVIUS"
      >
        DS
      </div>
    );
  }

  return (
    <div
      className={`${className} rounded-xl bg-white p-1 flex items-center justify-center shadow-xs border border-[#E3ECE5] shrink-0 overflow-hidden`}
    >
      <img
        src={BRAND_LOGO_URL}
        alt="DUKA SALVIUS"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}
