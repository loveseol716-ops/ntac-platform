export default function NTACLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 112" className="ntac-logo"
        role="img" aria-label="NTAC · NOLTO TRAINING CLUB"
        style={{ display: "block", width: 140, maxWidth: "100%", height: 32, margin: 0 }}>
      <g transform="translate(-3 -8)"><g fill="none" stroke="var(--lanes-accent, #80E6B9)" strokeWidth="6.8" transform="translate(9 0) skewX(-8)">
        <path d="M17 100V47A26 26 0 0 1 67.96 39.72L81.16 82.12A4 4 0 0 0 89 81V28"/>
        <path d="M28 100V47A15 15 0 0 1 57.4 42.8L70.6 85.2A15 15 0 0 0 100 81V28"/>
        <path d="M39 100V47A4 4 0 0 1 46.84 45.88L60.04 88.28A26 26 0 0 0 111 81V28"/>
      </g></g>
      <g fill="currentColor" transform="translate(137 8)">
        <path d="M0 64V0H14L51 41V0H67V64H53L16 23V64Z"/>
        <path d="M91 0H157V14H132V64H116V14H91Z"/>
        <path fillRule="evenodd" d="M173 64L202 0H221L251 64H233L227 50H196L190 64ZM202 37H221L211.5 15Z"/>
        <path d="M340 22H323C317 7 283 10 283 32S317 57 323 42H340C334 76 266 75 266 32S334 -12 340 22Z"/>
      </g>
      <text style={{ font: "bold 22px monospace", letterSpacing: "4.6px", textTransform: "none" }} x="137" y="104" fill="var(--lanes-accent, #80E6B9)" textLength="340" lengthAdjust="spacingAndGlyphs">NOLTO TRAINING CLUB</text>
    </svg>
  );
}
