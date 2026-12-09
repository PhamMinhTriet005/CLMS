/**
 * Custom vector SVG brand mark and multi-tone product illustrations styled
 * after Google Workspace & Microsoft cloud product pages.
 */

export function BrandLogoSvg({size = 28}: {size?: number}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M16 3L5.5 7.4V15.3C5.5 22.1 10 28.2 16 29.8C22 28.2 26.5 22.1 26.5 15.3V7.4L16 3Z"
        fill="#E8F0FE"
        stroke="#1A73E8"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M16 9.5C13.4 9.5 11.3 11.6 11.3 14.2C11.3 17.6 16 22.5 16 22.5C16 22.5 20.7 17.6 20.7 14.2C20.7 11.6 18.6 9.5 16 9.5Z"
        fill="#1A73E8"
      />
      <circle cx="16" cy="14.2" r="2" fill="#FFFFFF" />
    </svg>
  );
}

export type HeroPreviewMode = 'map' | 'zones' | 'alerts';

export function HeroShowcaseSvg({mode}: {mode: HeroPreviewMode}) {
  return (
    <svg
      viewBox="0 0 640 430"
      width="100%"
      height="100%"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="CLMS parent web workspace preview"
    >
      {/* Layered browser window frame */}
      <rect x="8" y="14" width="540" height="388" rx="14" fill="#FFFFFF" stroke="#DADCE0" strokeWidth="1.5" />
      <path
        d="M8 28C8 20.268 14.268 14 22 14H534C541.732 14 548 20.268 548 28V52H8V28Z"
        fill="#F8F9FA"
      />
      <line x1="8" y1="52" x2="548" y2="52" stroke="#E8EAED" strokeWidth="1" />
      <circle cx="30" cy="33" r="4.5" fill="#EA4335" fillOpacity="0.7" />
      <circle cx="45" cy="33" r="4.5" fill="#FBBC04" fillOpacity="0.85" />
      <circle cx="60" cy="33" r="4.5" fill="#34A853" fillOpacity="0.75" />
      <rect x="92" y="25" width="210" height="16" rx="8" fill="#FFFFFF" stroke="#E8EAED" />
      <text x="108" y="36" fill="#5F6368" fontSize="9.5" fontFamily="Inter, Segoe UI, sans-serif">
        clms.family/monitoring
      </text>

      {/* Subtle left workspace rail */}
      <rect x="8" y="52" width="124" height="350" fill="#FFFFFF" />
      <line x1="132" y1="52" x2="132" y2="402" stroke="#E8EAED" strokeWidth="1" />
      <rect
        x="16"
        y="74"
        width="106"
        height="28"
        rx="14"
        fill={mode === 'map' ? '#E8F0FE' : 'transparent'}
      />
      <rect x="28" y="84" width="10" height="10" rx="5" fill={mode === 'map' ? '#1A73E8' : '#9AA0A6'} />
      <rect x="46" y="85" width="60" height="7" rx="3.5" fill={mode === 'map' ? '#1967D2' : '#9AA0A6'} />

      <rect
        x="16"
        y="110"
        width="106"
        height="28"
        rx="14"
        fill={mode === 'zones' ? '#E8F0FE' : 'transparent'}
      />
      <rect x="28" y="120" width="10" height="10" rx="3" fill={mode === 'zones' ? '#1A73E8' : '#9AA0A6'} />
      <rect x="46" y="121" width="54" height="7" rx="3.5" fill={mode === 'zones' ? '#1967D2' : '#9AA0A6'} />

      <rect
        x="16"
        y="146"
        width="106"
        height="28"
        rx="14"
        fill={mode === 'alerts' ? '#E8F0FE' : 'transparent'}
      />
      <rect x="28" y="156" width="10" height="10" rx="5" fill={mode === 'alerts' ? '#D93025' : '#9AA0A6'} />
      <rect x="46" y="157" width="44" height="7" rx="3.5" fill={mode === 'alerts' ? '#1967D2' : '#9AA0A6'} />

      <rect x="28" y="192" width="10" height="10" rx="3" fill="#BDC1C6" />
      <rect x="46" y="193" width="64" height="7" rx="3.5" fill="#BDC1C6" />

      {/* Crisp vector city map canvas */}
      <rect x="148" y="70" width="382" height="314" rx="10" fill="#F1F3F4" stroke="#E8EAED" />
      {/* Park & school blocks */}
      <rect x="164" y="88" width="128" height="96" rx="8" fill="#E6F4EA" />
      <rect x="308" y="88" width="206" height="96" rx="8" fill="#FFFFFF" />
      <rect x="164" y="200" width="166" height="166" rx="8" fill="#FFFFFF" />
      <rect x="346" y="200" width="168" height="166" rx="8" fill="#E8F0FE" fillOpacity="0.55" />
      {/* Vector roads */}
      <line x1="148" y1="192" x2="530" y2="192" stroke="#FFFFFF" strokeWidth="9" />
      <line x1="300" y1="70" x2="300" y2="384" stroke="#FFFFFF" strokeWidth="9" />
      <line x1="338" y1="192" x2="338" y2="384" stroke="#FFFFFF" strokeWidth="7" />

      {/* Safe zone geometry switches cleanly by mode */}
      {mode === 'zones' ? (
        <>
          <polygon
            points="210,115 395,128 380,295 198,275"
            fill="#1A73E8"
            fillOpacity="0.14"
            stroke="#1A73E8"
            strokeWidth="2.5"
          />
          <circle cx="210" cy="115" r="6" fill="#FFFFFF" stroke="#1A73E8" strokeWidth="2.5" />
          <circle cx="395" cy="128" r="6" fill="#FFFFFF" stroke="#1A73E8" strokeWidth="2.5" />
          <circle cx="380" cy="295" r="6" fill="#FFFFFF" stroke="#1A73E8" strokeWidth="2.5" />
          <circle cx="198" cy="275" r="6" fill="#FFFFFF" stroke="#1A73E8" strokeWidth="2.5" />
          <text x="204" y="103" fill="#1967D2" fontSize="10" fontWeight="600" fontFamily="Inter, sans-serif">A</text>
          <text x="392" y="116" fill="#1967D2" fontSize="10" fontWeight="600" fontFamily="Inter, sans-serif">B</text>
          <text x="386" y="308" fill="#1967D2" fontSize="10" fontWeight="600" fontFamily="Inter, sans-serif">C</text>
          <text x="184" y="286" fill="#1967D2" fontSize="10" fontWeight="600" fontFamily="Inter, sans-serif">D</text>
        </>
      ) : (
        <>
          <circle
            cx="296"
            cy="218"
            r="96"
            fill={mode === 'alerts' ? '#FCE8E6' : '#1A73E8'}
            fillOpacity="0.16"
            stroke={mode === 'alerts' ? '#D93025' : '#1A73E8'}
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          {mode === 'map' && (
            <path
              d="M236 250C258 232 276 226 296 218"
              stroke="#1A73E8"
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}
          <circle
            cx={mode === 'alerts' ? 426 : 296}
            cy={mode === 'alerts' ? 248 : 218}
            r="16"
            fill={mode === 'alerts' ? '#D93025' : '#188038'}
            fillOpacity="0.18"
          />
          <circle
            cx={mode === 'alerts' ? 426 : 296}
            cy={mode === 'alerts' ? 248 : 218}
            r="8"
            fill={mode === 'alerts' ? '#D93025' : '#188038'}
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
        </>
      )}

      {/* Floating Google-Sites-style layered right-hand inspector card */}
      <g filter="url(#clmsFloatShadow)">
        <rect x="444" y="88" width="184" height="236" rx="12" fill="#FFFFFF" stroke="#DADCE0" strokeWidth="1.2" />
      </g>
      <text x="462" y="114" fill="#202124" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, Inter, sans-serif">
        {mode === 'map' ? 'Live Status' : mode === 'zones' ? 'Safe Zone Boundary' : 'Priority Alert'}
      </text>
      <line x1="444" y1="126" x2="628" y2="126" stroke="#E8EAED" />

      <rect
        x="462"
        y="140"
        width="148"
        height="34"
        rx="8"
        fill={mode === 'alerts' ? '#FCE8E6' : mode === 'zones' ? '#E8F0FE' : '#E6F4EA'}
      />
      <circle
        cx="478"
        cy="157"
        r="4.5"
        fill={mode === 'alerts' ? '#D93025' : mode === 'zones' ? '#1A73E8' : '#188038'}
      />
      <text
        x="490"
        y="161"
        fill={mode === 'alerts' ? '#C5221F' : mode === 'zones' ? '#1967D2' : '#137333'}
        fontSize="11"
        fontWeight="600"
        fontFamily="Inter, sans-serif"
      >
        {mode === 'map' ? 'Inside School Zone' : mode === 'zones' ? '4-Point Polygon' : 'Outside Boundary'}
      </text>

      <text x="462" y="198" fill="#5F6368" fontSize="10" fontFamily="Inter, sans-serif">GPS accuracy</text>
      <text x="568" y="198" fill="#202124" fontSize="10.5" fontWeight="600" fontFamily="Inter, sans-serif">± 4.2 m</text>
      <line x1="462" y1="208" x2="610" y2="208" stroke="#F1F3F4" />

      <text x="462" y="228" fill="#5F6368" fontSize="10" fontFamily="Inter, sans-serif">Battery</text>
      <text x="582" y="228" fill="#202124" fontSize="10.5" fontWeight="600" fontFamily="Inter, sans-serif">88%</text>
      <line x1="462" y1="238" x2="610" y2="238" stroke="#F1F3F4" />

      <text x="462" y="258" fill="#5F6368" fontSize="10" fontFamily="Inter, sans-serif">Updates</text>
      <text x="564" y="258" fill="#188038" fontSize="10.5" fontWeight="600" fontFamily="Inter, sans-serif">Real-time</text>

      <rect x="462" y="278" width="148" height="30" rx="15" fill="#1A73E8" />
      <text x="498" y="297" fill="#FFFFFF" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif">
        {mode === 'alerts' ? 'Acknowledge' : 'Open Map'}
      </text>

      <defs>
        <filter id="clmsFloatShadow" x="430" y="78" width="212" height="264" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#3C4043" floodOpacity="0.14" />
        </filter>
      </defs>
    </svg>
  );
}

export function FeatureGeofenceSvg() {
  return (
    <svg viewBox="0 0 460 300" width="100%" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="12" y="12" width="436" height="276" rx="16" fill="#F8F9FA" stroke="#DADCE0" />
      <rect x="34" y="34" width="180" height="232" rx="12" fill="#FFFFFF" stroke="#E8EAED" />
      <circle cx="124" cy="148" r="64" fill="#E8F0FE" stroke="#1A73E8" strokeWidth="2" strokeDasharray="5 4" />
      <circle cx="124" cy="148" r="7" fill="#188038" stroke="#FFFFFF" strokeWidth="2.5" />
      <text x="64" y="246" fill="#5F6368" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif">Point & Radius Circle</text>

      <rect x="234" y="34" width="192" height="232" rx="12" fill="#FFFFFF" stroke="#E8EAED" />
      <polygon points="274,88 394,104 378,208 262,190" fill="#E6F4EA" stroke="#188038" strokeWidth="2" />
      <circle cx="274" cy="88" r="5" fill="#FFFFFF" stroke="#188038" strokeWidth="2" />
      <circle cx="394" cy="104" r="5" fill="#FFFFFF" stroke="#188038" strokeWidth="2" />
      <circle cx="378" cy="208" r="5" fill="#FFFFFF" stroke="#188038" strokeWidth="2" />
      <circle cx="262" cy="190" r="5" fill="#FFFFFF" stroke="#188038" strokeWidth="2" />
      <text x="272" y="246" fill="#5F6368" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif">Four-Point Polygon</text>
    </svg>
  );
}

export function FeatureAlertsSvg() {
  return (
    <svg viewBox="0 0 460 300" width="100%" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="12" y="12" width="436" height="276" rx="16" fill="#F8F9FA" stroke="#DADCE0" />
      <rect x="44" y="42" width="372" height="68" rx="12" fill="#FFFFFF" stroke="#FAD2CF" strokeWidth="1.5" />
      <circle cx="78" cy="76" r="16" fill="#FCE8E6" />
      <path d="M78 68V78M78 82.5V83" stroke="#D93025" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="108" y="62" width="142" height="10" rx="5" fill="#202124" />
      <rect x="108" y="80" width="196" height="8" rx="4" fill="#80868B" />
      <rect x="336" y="63" width="62" height="26" rx="13" fill="#D93025" />

      <rect x="44" y="126" width="372" height="62" rx="12" fill="#FFFFFF" stroke="#DADCE0" />
      <circle cx="78" cy="157" r="15" fill="#FEF7E0" />
      <circle cx="78" cy="157" r="6" fill="#E37400" />
      <rect x="108" y="145" width="164" height="9" rx="4.5" fill="#202124" />
      <rect x="108" y="162" width="128" height="7" rx="3.5" fill="#9AA0A6" />

      <rect x="44" y="204" width="372" height="58" rx="12" fill="#FFFFFF" stroke="#DADCE0" />
      <circle cx="78" cy="233" r="15" fill="#E6F4EA" />
      <path d="M72 233L76 237L85 228" stroke="#188038" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="108" y="222" width="150" height="9" rx="4.5" fill="#202124" />
      <rect x="108" y="238" width="112" height="7" rx="3.5" fill="#9AA0A6" />
    </svg>
  );
}

export function FeatureHistorySvg() {
  return (
    <svg viewBox="0 0 460 300" width="100%" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="12" y="12" width="436" height="276" rx="16" fill="#F8F9FA" stroke="#DADCE0" />
      <rect x="36" y="34" width="388" height="176" rx="12" fill="#FFFFFF" stroke="#E8EAED" />
      <path
        d="M78 164C122 164 134 102 184 102C234 102 248 152 294 148C338 144 352 84 384 84"
        stroke="#1A73E8"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="78" cy="164" r="7" fill="#188038" stroke="#FFFFFF" strokeWidth="2.5" />
      <circle cx="184" cy="102" r="6" fill="#1A73E8" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="294" cy="148" r="6" fill="#1A73E8" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="384" cy="84" r="8" fill="#D93025" stroke="#FFFFFF" strokeWidth="2.5" />

      <rect x="36" y="226" width="388" height="38" rx="10" fill="#FFFFFF" stroke="#DADCE0" />
      <circle cx="58" cy="245" r="10" fill="#1A73E8" />
      <path d="M55 240.5L63 245L55 249.5V240.5Z" fill="#FFFFFF" />
      <rect x="82" y="242" width="318" height="6" rx="3" fill="#E8EAED" />
      <rect x="82" y="242" width="210" height="6" rx="3" fill="#1A73E8" />
      <circle cx="292" cy="245" r="8" fill="#FFFFFF" stroke="#1A73E8" strokeWidth="2.5" />
    </svg>
  );
}

export function FeaturePrivacySvg() {
  return (
    <svg viewBox="0 0 460 300" width="100%" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="12" y="12" width="436" height="276" rx="16" fill="#F8F9FA" stroke="#DADCE0" />
      <rect x="128" y="38" width="204" height="224" rx="14" fill="#FFFFFF" stroke="#DADCE0" />
      <circle cx="230" cy="96" r="28" fill="#E8F0FE" />
      <path
        d="M230 78L213 85V98C213 109.5 220.2 120 230 123C239.8 120 247 109.5 247 98V85L230 78Z"
        fill="#1A73E8"
      />
      <path d="M224 98L228 102L237 93" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="164" y="146" width="132" height="10" rx="5" fill="#202124" />
      <rect x="152" y="168" width="156" height="8" rx="4" fill="#80868B" />
      <rect x="164" y="194" width="132" height="34" rx="8" fill="#F8F9FA" stroke="#DADCE0" />
      <text x="192" y="216" fill="#1A73E8" fontSize="14" fontWeight="700" letterSpacing="4" fontFamily="monospace">
        482 910
      </text>
    </svg>
  );
}
