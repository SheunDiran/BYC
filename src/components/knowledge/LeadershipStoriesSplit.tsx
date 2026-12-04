import React from 'react';

export const LeadershipStoriesSplit: React.FC<{ darkSurface?: boolean }> = ({
  darkSurface = false,
}) => {
  const cardClass = darkSurface
    ? 'rounded-2xl border border-[#FFFFFF]/15 bg-[#07211A] p-5 space-y-3'
    : 'rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#111424] p-5 space-y-3';

  return (
    <section
      aria-label="Resourcefulness illustrations: Wangari Maathai and William Kamkwamba"
      className="grid grid-cols-1 md:grid-cols-2 gap-4"
    >
      {/* Wangari Maathai — Botanical & Community Root Symbol (Zero fake photo) */}
      <article className={cardClass}>
        <div className="flex items-start gap-4">
          <div
            className={`w-16 h-16 rounded-2xl shrink-0 flex items-center justify-center border ${
              darkSurface
                ? 'border-[#34D399]/30 bg-[#0D3529]'
                : 'border-[#BBF7D0] dark:border-[#1E3A38] bg-[#ECFDF5] dark:bg-[#132625]'
            }`}
          >
            <svg viewBox="0 0 64 64" className="w-11 h-11" fill="none" aria-hidden="true">
              <path
                d="M32 52V24"
                stroke="#0F766E"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M32 34C22 34 16 26 16 18C24 18 32 24 32 34Z"
                fill="#10B981"
                fillOpacity="0.35"
                stroke="#0F766E"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M32 28C42 28 48 20 48 12C40 12 32 18 32 28Z"
                fill="#34D399"
                fillOpacity="0.4"
                stroke="#0F766E"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M20 52H44"
                stroke="#0F766E"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="space-y-1 min-w-0">
            <p
              className={`text-xs font-semibold ${
                darkSurface ? 'text-[#5EEAD4]' : 'text-[#0F766E] dark:text-[#5EEAD4]'
              }`}
            >
              Kenya · Community Ecological Action
            </p>
            <h4 className="font-display text-lg font-bold">Wangari Maathai</h4>
          </div>
        </div>
        <p
          className={`text-sm leading-relaxed ${
            darkSurface ? 'text-[#CBD5E1]' : 'text-[#52525B] dark:text-[#B9BFE3]'
          }`}
        >
          Showed how grassroots community-based environmental work in Kenya could grow step by step into enduring social and environmental transformation.
        </p>
      </article>

      {/* William Kamkwamba — Windmill Ingenuity Symbol (Zero fake photo) */}
      <article className={cardClass}>
        <div className="flex items-start gap-4">
          <div
            className={`w-16 h-16 rounded-2xl shrink-0 flex items-center justify-center border ${
              darkSurface
                ? 'border-[#FF6B4A]/35 bg-[#2A1815]'
                : 'border-[#FED7AA] dark:border-[#4A2B24] bg-[#FFF4F0] dark:bg-[#24171A]'
            }`}
          >
            <svg viewBox="0 0 64 64" className="w-11 h-11" fill="none" aria-hidden="true">
              <path
                d="M26 52L32 26L38 52"
                stroke="#EA580C"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line x1="27.5" y1="42" x2="36.5" y2="42" stroke="#EA580C" strokeWidth="2" />
              <circle cx="32" cy="24" r="3.5" fill="#FF6B4A" />
              <path
                d="M32 20V8L36 12L32 20Z"
                fill="#FF6B4A"
                fillOpacity="0.45"
                stroke="#EA580C"
                strokeWidth="1.8"
              />
              <path
                d="M35 26L46 33L41 36L35 26Z"
                fill="#FF6B4A"
                fillOpacity="0.45"
                stroke="#EA580C"
                strokeWidth="1.8"
              />
              <path
                d="M29 26L18 33L21 28L29 26Z"
                fill="#FF6B4A"
                fillOpacity="0.45"
                stroke="#EA580C"
                strokeWidth="1.8"
              />
            </svg>
          </div>

          <div className="space-y-1 min-w-0">
            <p
              className={`text-xs font-semibold ${
                darkSurface ? 'text-[#FDA4AF]' : 'text-[#C2410C] dark:text-[#FDBA74]'
              }`}
            >
              Malawi · Resourceful Problem-Solving
            </p>
            <h4 className="font-display text-lg font-bold">William Kamkwamba</h4>
          </div>
        </div>
        <p
          className={`text-sm leading-relaxed ${
            darkSurface ? 'text-[#CBD5E1]' : 'text-[#52525B] dark:text-[#B9BFE3]'
          }`}
        >
          Demonstrated how curiosity, creativity, and determination empower young people to turn limited materials into practical community solutions.
        </p>
      </article>
    </section>
  );
};
